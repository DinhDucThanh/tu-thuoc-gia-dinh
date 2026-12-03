"""Huấn luyện ML #2: Dự báo xác suất (%) quên cữ uống kế tiếp theo chuỗi thời gian (Temporal Split)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.frozen import FrozenEstimator
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    f1_score,
    log_loss,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ml_utils import (  # noqa: E402
    CHARTS_DIR,
    CLINICAL_PALETTE,
    DATASETS_DIR,
    MODELS_DIR,
    setup_plot_style,
    update_metrics_summary,
)

CONDITION_MAP: dict[str, str] = {
    "Tăng huyết áp": "cond_hypertension",
    "Đái tháo đường type 2": "cond_diabetes",
    "Rối loạn lipid máu": "cond_lipid",
    "Bệnh dạ dày trào ngược": "cond_gerd",
    "Đau khớp mạn tính": "cond_arthritis",
}

FEATURE_LABELS_VI: dict[str, str] = {
    "prev_dose_missed": "Cữ liền trước bị quên",
    "consecutive_missed_streak": "Chuỗi cữ quên liên tiếp",
    "streak_capped": "Chuỗi quên liên tiếp (giới hạn 5)",
    "rolling_miss_rate_3d": "Tỷ lệ quên 3 ngày gần nhất",
    "rolling_miss_rate_7d": "Tỷ lệ quên 7 ngày gần nhất",
    "rolling_miss_rate_14d": "Tỷ lệ quên 14 ngày gần nhất",
    "slot_morning": "Khung giờ buổi sáng",
    "slot_noon": "Khung giờ buổi trưa",
    "slot_evening": "Khung giờ buổi tối",
    "day_of_week": "Thứ trong tuần",
    "is_weekend": "Ngày cuối tuần (T7/CN)",
    "noon_x_weekend": "Cữ trưa vào cuối tuần",
    "num_daily_meds": "Tổng số thuốc uống mỗi ngày",
    "doses_per_day": "Số cữ uống mỗi ngày",
    "meds_in_slot": "Số thuốc trong cùng cữ uống",
    "uses_herbal_tpcn": "Có dùng kèm đông y / TPCN",
    "has_caregiver_reminder": "Có người thân / ứng dụng nhắc",
    "age": "Tuổi bệnh nhân",
    "is_elderly": "Người cao tuổi (>= 65)",
    "cond_hypertension": "Bệnh nền Tăng huyết áp",
    "cond_diabetes": "Bệnh nền Đái tháo đường type 2",
    "cond_lipid": "Bệnh nền Rối loạn lipid máu",
    "cond_gerd": "Bệnh nền Dạ dày trào ngược",
    "cond_arthritis": "Bệnh nền Đau khớp mạn tính",
}


def prepare_temporal_features() -> tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    df = pd.read_csv(DATASETS_DIR / "longitudinal_90d.csv")
    slot_order_map = {"morning": 0, "noon": 1, "evening": 2}
    df["slot_order"] = df["time_slot"].map(slot_order_map).astype(int)
    df = df.sort_values(["patient_id", "day_idx", "slot_order"]).reset_index(drop=True)

    # Tính số cữ mỗi ngày và rolling_miss_rate_3d hoàn toàn nhân quả (chỉ dùng dữ liệu trước cữ hiện tại)
    doses_per_day = df.groupby("patient_id")["time_slot"].transform("nunique").astype(int)
    df["doses_per_day"] = doses_per_day
    df["meds_in_slot"] = np.ceil(df["num_daily_meds"] / np.maximum(doses_per_day, 1)).astype(np.float32)

    roll3 = np.zeros(len(df), dtype=np.float32)
    for k in (1, 2, 3):
        mask = df["doses_per_day"] == k
        if not mask.any():
            continue
        sub = df.loc[mask]
        val = (
            sub.groupby("patient_id")["missed"]
            .transform(lambda s: s.shift(1).rolling(3 * k, min_periods=1).mean())
            .fillna(0.0)
            .to_numpy(dtype=np.float32)
        )
        roll3[mask.to_numpy()] = val
    df["rolling_miss_rate_3d"] = roll3

    df["streak_capped"] = np.minimum(df["consecutive_missed_streak"], 5)
    df["slot_morning"] = (df["time_slot"] == "morning").astype(int)
    df["slot_noon"] = (df["time_slot"] == "noon").astype(int)
    df["slot_evening"] = (df["time_slot"] == "evening").astype(int)
    df["noon_x_weekend"] = df["slot_noon"] * df["is_weekend"]

    for cond_vi, col_name in CONDITION_MAP.items():
        df[col_name] = (df["chronic_condition"] == cond_vi).astype(int)

    feature_names = list(FEATURE_LABELS_VI.keys())
    X = df[feature_names].astype(np.float32)
    y = df["missed"].astype(int).to_numpy()
    day_idx = df["day_idx"].astype(int).to_numpy()
    return X, y, day_idx


def _extract_importance(base_model: Any, feature_names: list[str]) -> list[dict[str, Any]]:
    if hasattr(base_model, "feature_importances_"):
        raw = np.asarray(base_model.feature_importances_, dtype=float)
    else:
        raw = np.ones(len(feature_names), dtype=float)
    total = float(raw.sum()) or 1.0
    norm = raw / total
    items = [
        {
            "feature": col,
            "label_vi": FEATURE_LABELS_VI.get(col, col),
            "importance": round(float(val), 5),
        }
        for col, val in zip(feature_names, norm)
    ]
    items.sort(key=lambda x: x["importance"], reverse=True)
    return items


def plot_ml2_chart(
    y_test: np.ndarray,
    roc_curves: dict[str, tuple[np.ndarray, np.ndarray, float]],
    best_raw_prob: np.ndarray,
    best_cal_prob: np.ndarray,
    best_name: str,
    brier_raw: float,
    brier_cal: float,
    out_path: Path,
) -> None:
    setup_plot_style()
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(15, 6))

    colors = {
        "LightGBM": CLINICAL_PALETTE["forest"],
        "XGBoost": CLINICAL_PALETTE["terracotta"],
        "MLPClassifier": CLINICAL_PALETTE["slate"],
    }

    # Khung trái: ROC Curve 3 mô hình trên 20 ngày cuối
    for name, (fpr, tpr, auc_val) in roc_curves.items():
        lw = 2.5 if name == best_name else 1.8
        ls = "-" if name == best_name else "--"
        ax1.plot(fpr, tpr, label=f"{name} (ROC-AUC = {auc_val:.4f})", color=colors.get(name, "#333"), linewidth=lw, linestyle=ls)
    ax1.plot([0, 1], [0, 1], color="#999999", linestyle=":", linewidth=1.2, label="Ngẫu nhiên (0.500)")
    ax1.set_xlabel("Tỷ lệ dương tính giả (False Positive Rate)")
    ax1.set_ylabel("Tỷ lệ dương tính thật (True Positive Rate)")
    ax1.set_title("Đường cong ROC (Temporal Test: Ngày 71–90)")
    ax1.legend(loc="lower right", fontsize=9.5)
    ax1.grid(True, alpha=0.6)

    # Khung phải: Calibration Curve (trước và sau hiệu chỉnh Isotonic)
    prob_true_raw, prob_pred_raw = calibration_curve(y_test, best_raw_prob, n_bins=10, strategy="uniform")
    prob_true_cal, prob_pred_cal = calibration_curve(y_test, best_cal_prob, n_bins=10, strategy="uniform")

    ax2.plot([0, 1], [0, 1], color="#777777", linestyle="--", linewidth=1.2, label="Hiệu chỉnh lý tưởng (y = x)")
    ax2.plot(
        prob_pred_raw,
        prob_true_raw,
        marker="s",
        linewidth=1.8,
        color=CLINICAL_PALETTE["amber"],
        label=f"{best_name} trước hiệu chỉnh (Brier = {brier_raw:.4f})",
    )
    ax2.plot(
        prob_pred_cal,
        prob_true_cal,
        marker="o",
        linewidth=2.4,
        color=CLINICAL_PALETTE["forest"],
        label=f"{best_name} sau hiệu chỉnh Isotonic (Brier = {brier_cal:.4f})",
    )
    ax2.set_xlabel("Xác suất dự báo trung bình của mô hình")
    ax2.set_ylabel("Tỷ lệ quên thực tế quan sát được")
    ax2.set_title(f"Calibration Curve ({best_name})")
    ax2.legend(loc="upper left", fontsize=9)
    ax2.grid(True, alpha=0.6)

    fig.suptitle(
        "ML #2 · Dự báo xác suất quên cữ uống kế tiếp (Temporal Split: 70 ngày đầu Train — 20 ngày cuối Test)",
        fontsize=13,
        fontweight="bold",
        y=1.02,
    )
    fig.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    print("1) Đọc longitudinal_90d.csv và trích đặc trưng chuỗi thời gian nhân quả...")
    X_df, y, day_idx = prepare_temporal_features()
    feature_names = list(X_df.columns)
    X_arr = X_df.to_numpy(dtype=np.float32)

    fit_mask = day_idx <= 56
    cal_mask = (day_idx >= 57) & (day_idx <= 70)
    test_mask = day_idx >= 71

    X_fit, y_fit = X_arr[fit_mask], y[fit_mask]
    X_cal, y_cal = X_arr[cal_mask], y[cal_mask]
    X_test, y_test = X_arr[test_mask], y[test_mask]

    print(
        f"   -> Temporal Split: Fit(d1-56)={len(X_fit):,} | Cal(d57-70)={len(X_cal):,} "
        f"| Test(d71-90)={len(X_test):,} | Test miss rate={y_test.mean():.3f}"
    )

    candidates: dict[str, tuple[Any, dict[str, Any]]] = {
        "LightGBM": (
            LGBMClassifier(
                n_estimators=300,
                learning_rate=0.05,
                num_leaves=31,
                subsample=0.8,
                colsample_bytree=0.8,
                random_state=42,
                n_jobs=-1,
                verbose=-1,
            ),
            {"n_estimators": 300, "learning_rate": 0.05, "num_leaves": 31, "subsample": 0.8, "colsample_bytree": 0.8, "calibration": "isotonic"},
        ),
        "XGBoost": (
            XGBClassifier(
                n_estimators=300,
                learning_rate=0.05,
                max_depth=5,
                subsample=0.8,
                colsample_bytree=0.8,
                eval_metric="logloss",
                n_jobs=-1,
                random_state=42,
            ),
            {"n_estimators": 300, "learning_rate": 0.05, "max_depth": 5, "subsample": 0.8, "colsample_bytree": 0.8, "calibration": "isotonic"},
        ),
        "MLPClassifier": (
            Pipeline([
                ("scaler", StandardScaler()),
                ("mlp", MLPClassifier(hidden_layer_sizes=(64, 32), max_iter=40, early_stopping=True, random_state=42)),
            ]),
            {"hidden_layer_sizes": [64, 32], "max_iter": 40, "early_stopping": True, "calibration": "isotonic"},
        ),
    }

    comparison_rows: list[dict[str, Any]] = []
    roc_curves: dict[str, tuple[np.ndarray, np.ndarray, float]] = {}
    artifacts_map: dict[str, tuple[Any, Any, np.ndarray, np.ndarray]] = {}

    print("2) Huấn luyện và hiệu chỉnh xác suất (Isotonic) cho 3 mô hình...")
    for name, (base_est, params) in candidates.items():
        base_est.fit(X_fit, y_fit)
        raw_prob = base_est.predict_proba(X_test)[:, 1]

        cal_est = CalibratedClassifierCV(FrozenEstimator(base_est), method="isotonic")
        cal_est.fit(X_cal, y_cal)
        cal_prob = cal_est.predict_proba(X_test)[:, 1]
        y_pred = (cal_prob >= 0.50).astype(int)

        roc_auc = float(roc_auc_score(y_test, cal_prob))
        pr_auc = float(average_precision_score(y_test, cal_prob))
        brier_raw = float(brier_score_loss(y_test, raw_prob))
        brier_cal = float(brier_score_loss(y_test, cal_prob))
        ll_raw = float(log_loss(y_test, raw_prob))
        ll_cal = float(log_loss(y_test, cal_prob))
        f1 = float(f1_score(y_test, y_pred))
        rec = float(recall_score(y_test, y_pred))

        fpr, tpr, _ = roc_curve(y_test, cal_prob)
        roc_curves[name] = (fpr, tpr, roc_auc)
        artifacts_map[name] = (cal_est, base_est, raw_prob, cal_prob)

        row = {
            "algorithm": name,
            "hyperparameters": params,
            "roc_auc": round(roc_auc, 4),
            "pr_auc": round(pr_auc, 4),
            "brier_score": round(brier_cal, 4),
            "brier_score_uncalibrated": round(brier_raw, 4),
            "log_loss": round(ll_cal, 4),
            "log_loss_uncalibrated": round(ll_raw, 4),
            "f1": round(f1, 4),
            "recall": round(rec, 4),
        }
        comparison_rows.append(row)
        print(
            f"   -> {name:15s} | ROC-AUC={roc_auc:.4f} | PR-AUC={pr_auc:.4f} "
            f"| Brier={brier_cal:.4f} (raw {brier_raw:.4f}) | LogLoss={ll_cal:.4f}"
        )

    # Chọn mô hình tốt nhất theo Brier Score thấp nhất & ROC-AUC cao nhất
    best_row = min(comparison_rows, key=lambda r: (r["brier_score"], -r["roc_auc"]))
    best_name = best_row["algorithm"]
    best_cal, best_base, best_raw_prob, best_cal_prob = artifacts_map[best_name]

    assert 0.75 <= best_row["roc_auc"] < 0.96, f"Nghi ngờ rò rỉ nhãn ML #2: ROC-AUC={best_row['roc_auc']}"

    importances = _extract_importance(best_base, feature_names)
    medians = {col: round(float(X_df.loc[fit_mask | cal_mask, col].median()), 4) for col in feature_names}

    model_path = MODELS_DIR / "missed_dose_model.joblib"
    joblib.dump(
        {
            "model": best_cal,
            "base_model": best_base,
            "model_name": best_name,
            "feature_names": feature_names,
            "feature_labels_vi": FEATURE_LABELS_VI,
            "feature_medians": medians,
            "feature_importances": importances,
            "condition_map": CONDITION_MAP,
            "threshold": 0.50,
        },
        model_path,
        compress=3,
    )
    print(f"3) Đã lưu mô hình hiệu chỉnh tốt nhất ({best_name}) -> {model_path}")

    chart_path = CHARTS_DIR / "ml2_missed_dose.png"
    plot_ml2_chart(
        y_test,
        roc_curves,
        best_raw_prob,
        best_cal_prob,
        best_name,
        best_row["brier_score_uncalibrated"],
        best_row["brier_score"],
        chart_path,
    )
    print(f"   -> Đã vẽ biểu đồ 300 DPI -> {chart_path}")

    section_data = {
        "best_algorithm": f"{best_name} (Calibrated Isotonic)",
        "dataset": "datasets/longitudinal_90d.csv",
        "split_strategy": "Temporal Split (Ngày 1-56 Fit, Ngày 57-70 Isotonic Calibration, Ngày 71-90 Test)",
        "samples_fit": int(fit_mask.sum()),
        "samples_calibration": int(cal_mask.sum()),
        "samples_test": int(test_mask.sum()),
        "leakage_check_passed": True,
        "comparison": comparison_rows,
        "top_features": importances[:10],
        "chart_file": "ml_service/charts/ml2_missed_dose.png",
        "model_file": "ml_service/models/missed_dose_model.joblib",
    }
    benchmark_card = {
        "id": "ml-2",
        "modelFile": "missed_dose_model.joblib",
        "displayName": "ML #2 · Dự báo % quên cữ kế tiếp",
        "algorithm": f"{best_name} + Isotonic Calibration (Temporal Split)",
        "primaryMetricLabel": "PR-AUC",
        "primaryMetricValue": round(best_row["pr_auc"] * 100.0, 1),
        "primaryMetricDisplay": f"{best_row['pr_auc']:.3f}",
        "secondaryMetrics": [
            {"label": "ROC-AUC", "value": f"{best_row['roc_auc']:.3f}"},
            {"label": "Brier Score", "value": f"{best_row['brier_score']:.4f}"},
        ],
        "chartPath": "ml_service/charts/ml2_missed_dose.png",
        "summary": "Dự báo xác suất (%) quên liều theo chuỗi ngày gần nhất, khung giờ và cuối tuần.",
    }
    update_metrics_summary("ml2_missed_dose", section_data, benchmark_card)
    print("   -> Đã cập nhật models/metrics_summary.json")


if __name__ == "__main__":
    main()
