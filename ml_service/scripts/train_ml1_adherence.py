"""Huấn luyện ML #1: Dự đoán nguy cơ không tuân thủ dùng thuốc (5-Fold Stratified CV)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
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

FEATURE_LABELS_VI: dict[str, str] = {
    "age_midpoint": "Độ tuổi trung bình",
    "is_elderly": "Người cao tuổi (>= 65)",
    "gender_male": "Giới tính nam",
    "time_in_hospital": "Số ngày nằm viện",
    "num_lab_procedures": "Số xét nghiệm cận lâm sàng",
    "num_procedures": "Số thủ thuật y khoa",
    "num_medications": "Tổng số thuốc đang dùng",
    "is_polypharmacy": "Đa thuốc (>= 10 thuốc)",
    "number_outpatient": "Lượt khám ngoại trú trước đó",
    "number_emergency": "Lượt cấp cứu trước đó",
    "number_inpatient": "Lượt nội trú trước đó",
    "prior_visits_total": "Tổng lượt khám/nhập viện trước",
    "number_diagnoses": "Số chẩn đoán bệnh kèm",
    "num_active_diabetes_meds": "Số thuốc tiểu đường đang kê",
    "num_med_dose_changes": "Số thuốc thay đổi liều",
    "med_changed": "Có điều chỉnh phác đồ thuốc",
    "on_diabetes_med": "Đang dùng thuốc đái tháo đường",
    "on_insulin": "Đang sử dụng Insulin",
    "a1c_result_code": "Mức chỉ số HbA1c",
    "max_glu_serum_code": "Mức đường huyết huyết thanh",
    "meds_per_diagnosis": "Số thuốc / mỗi bệnh lý",
    "acute_visit_ratio": "Tỷ lệ nhập viện/cấp cứu cấp tính",
}


def load_features() -> tuple[pd.DataFrame, np.ndarray]:
    df = pd.read_csv(DATASETS_DIR / "adherence_real.csv")
    y = df["non_adherent_risk"].astype(int).to_numpy()

    leak_or_id_cols = [
        "patient_nbr",
        "encounter_id",
        "age_bracket",
        "readmitted_raw",
        "readmitted_30d",
        "non_adherent_risk",
    ]
    X = df.drop(columns=leak_or_id_cols).copy()
    X["gender_male"] = (X.pop("gender") == "Male").astype(int)
    X["meds_per_diagnosis"] = X["num_medications"] / np.maximum(X["number_diagnoses"], 1)
    X["acute_visit_ratio"] = (X["number_emergency"] + X["number_inpatient"]) / (X["prior_visits_total"] + 1.0)

    ordered_cols = list(FEATURE_LABELS_VI.keys())
    X = X[ordered_cols].astype(np.float32)
    return X, y


def _get_feature_importance(model: Any, feature_names: list[str]) -> list[dict[str, Any]]:
    if hasattr(model, "named_steps") and "clf" in model.named_steps:
        raw = np.abs(model.named_steps["clf"].coef_[0])
    else:
        raw = np.asarray(model.feature_importances_, dtype=float)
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


def plot_ml1_chart(
    cv_summary: list[dict[str, Any]],
    top_features: list[dict[str, Any]],
    best_name: str,
    out_path: Path,
) -> None:
    setup_plot_style()
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(15, 6), gridspec_kw={"width_ratios": [1.05, 1.0]})

    # Khung trái: So sánh 3 thuật toán qua 5-Fold Stratified CV
    metrics_keys = ["roc_auc", "pr_auc", "f1", "recall"]
    metrics_labels = ["ROC-AUC", "PR-AUC", "F1-Score", "Recall"]
    x = np.arange(len(metrics_keys))
    width = 0.25
    colors = [CLINICAL_PALETTE["slate"], CLINICAL_PALETTE["sage"], CLINICAL_PALETTE["forest"]]

    for idx, row in enumerate(cv_summary):
        means = [row[f"cv_{k}_mean"] for k in metrics_keys]
        stds = [row[f"cv_{k}_std"] for k in metrics_keys]
        bars = ax1.bar(
            x + (idx - 1) * width,
            means,
            width=width,
            yerr=stds,
            capsize=3,
            label=row["algorithm"],
            color=colors[idx % len(colors)],
            alpha=0.92,
            edgecolor="#FFFFFF",
            linewidth=0.8,
        )
        for bar, val in zip(bars, means):
            ax1.text(
                bar.get_x() + bar.get_width() / 2.0,
                val + 0.015,
                f"{val:.3f}",
                ha="center",
                va="bottom",
                fontsize=8,
                fontweight="bold",
            )

    ax1.set_xticks(x)
    ax1.set_xticklabels(metrics_labels, fontsize=10, fontweight="bold")
    ax1.set_ylim(0.0, 0.92)
    ax1.set_ylabel("Giá trị chỉ số (5-Fold Stratified CV)")
    ax1.set_title(f"Đối chứng 3 mô hình ML #1 (Tốt nhất: {best_name})")
    ax1.grid(axis="y", alpha=0.6)
    ax1.legend(loc="upper right", fontsize=9)

    # Khung phải: Top 10 yếu tố ảnh hưởng
    top10 = list(reversed(top_features[:10]))
    y_pos = np.arange(len(top10))
    vals = [t["importance"] * 100.0 for t in top10]
    labels = [t["label_vi"] for t in top10]
    bar_colors = [CLINICAL_PALETTE["terracotta"] if i >= len(top10) - 3 else CLINICAL_PALETTE["forest"] for i in range(len(top10))]

    bars2 = ax2.barh(y_pos, vals, color=bar_colors, alpha=0.90, height=0.66)
    for bar, v in zip(bars2, vals):
        ax2.text(v + 0.35, bar.get_y() + bar.get_height() / 2.0, f"{v:.1f}%", va="center", fontsize=8.5, fontweight="bold")

    ax2.set_yticks(y_pos)
    ax2.set_yticklabels(labels, fontsize=9.5)
    ax2.set_xlim(0.0, max(vals) * 1.18)
    ax2.set_xlabel("Mức độ đóng góp tương đối (%)")
    ax2.set_title(f"Top 10 yếu tố ảnh hưởng ({best_name})")
    ax2.grid(axis="x", alpha=0.6)

    fig.suptitle(
        "ML #1 · Dự đoán nguy cơ không tuân thủ dùng thuốc (UCI 69.987 bệnh nhân)",
        fontsize=13.5,
        fontweight="bold",
        y=1.02,
    )
    fig.tight_layout()
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    print("1) Đọc dữ liệu thật adherence_real.csv và trích 22 đặc trưng chống rò rỉ nhãn...")
    X, y = load_features()
    feature_names = list(X.columns)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )
    neg = int((y_train == 0).sum())
    pos = int((y_train == 1).sum())
    scale_pos = neg / max(pos, 1)
    print(f"   -> Train: {len(X_train):,} | Holdout Test: {len(X_test):,} | Tỷ lệ dương tính: {y.mean():.3f}")

    candidates: dict[str, tuple[Any, dict[str, Any]]] = {
        "Logistic Regression": (
            Pipeline([
                ("scaler", StandardScaler()),
                ("clf", LogisticRegression(class_weight="balanced", C=1.0, max_iter=1000, random_state=42)),
            ]),
            {"class_weight": "balanced", "C": 1.0, "max_iter": 1000},
        ),
        "Random Forest": (
            RandomForestClassifier(
                n_estimators=250,
                max_depth=12,
                min_samples_leaf=10,
                class_weight="balanced",
                n_jobs=-1,
                random_state=42,
            ),
            {"n_estimators": 250, "max_depth": 12, "min_samples_leaf": 10, "class_weight": "balanced"},
        ),
        "XGBoost": (
            XGBClassifier(
                n_estimators=300,
                max_depth=5,
                learning_rate=0.05,
                subsample=0.8,
                colsample_bytree=0.8,
                scale_pos_weight=round(scale_pos, 4),
                eval_metric="logloss",
                n_jobs=-1,
                random_state=42,
            ),
            {
                "n_estimators": 300,
                "max_depth": 5,
                "learning_rate": 0.05,
                "subsample": 0.8,
                "colsample_bytree": 0.8,
                "scale_pos_weight": round(scale_pos, 4),
            },
        ),
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    scoring = {
        "roc_auc": "roc_auc",
        "pr_auc": "average_precision",
        "f1": "f1",
        "recall": "recall",
        "precision": "precision",
        "accuracy": "accuracy",
    }

    comparison_rows: list[dict[str, Any]] = []
    fitted_models: dict[str, Any] = {}

    print("2) Chạy 5-Fold Stratified Cross-Validation cho 3 mô hình...")
    for name, (estimator, params) in candidates.items():
        cv_res = cross_validate(estimator, X_train, y_train, cv=cv, scoring=scoring, n_jobs=1)
        estimator.fit(X_train, y_train)
        fitted_models[name] = estimator

        y_prob = estimator.predict_proba(X_test)[:, 1]
        y_pred = (y_prob >= 0.50).astype(int)

        row = {
            "algorithm": name,
            "hyperparameters": params,
            "cv_roc_auc_mean": round(float(cv_res["test_roc_auc"].mean()), 4),
            "cv_roc_auc_std": round(float(cv_res["test_roc_auc"].std()), 4),
            "cv_pr_auc_mean": round(float(cv_res["test_pr_auc"].mean()), 4),
            "cv_pr_auc_std": round(float(cv_res["test_pr_auc"].std()), 4),
            "cv_f1_mean": round(float(cv_res["test_f1"].mean()), 4),
            "cv_f1_std": round(float(cv_res["test_f1"].std()), 4),
            "cv_recall_mean": round(float(cv_res["test_recall"].mean()), 4),
            "cv_recall_std": round(float(cv_res["test_recall"].std()), 4),
            "test_roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
            "test_pr_auc": round(float(average_precision_score(y_test, y_prob)), 4),
            "test_f1": round(float(f1_score(y_test, y_pred)), 4),
            "test_recall": round(float(recall_score(y_test, y_pred)), 4),
            "test_precision": round(float(precision_score(y_test, y_pred)), 4),
            "test_accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        }
        comparison_rows.append(row)
        print(
            f"   -> {name:20s} | CV ROC-AUC={row['cv_roc_auc_mean']:.4f}±{row['cv_roc_auc_std']:.4f} "
            f"| Test ROC-AUC={row['test_roc_auc']:.4f} | Test F1={row['test_f1']:.4f} | Recall={row['test_recall']:.4f}"
        )

    best_row = max(comparison_rows, key=lambda r: r["cv_roc_auc_mean"])
    best_name = best_row["algorithm"]
    best_model = fitted_models[best_name]

    # Kiểm tra chống rò rỉ nhãn
    assert 0.60 <= best_row["cv_roc_auc_mean"] < 0.99, f"Nghi ngờ rò rỉ dữ liệu: CV ROC-AUC={best_row['cv_roc_auc_mean']}"
    assert 0.60 <= best_row["test_roc_auc"] < 0.99, f"Nghi ngờ rò rỉ dữ liệu: Test ROC-AUC={best_row['test_roc_auc']}"

    importances = _get_feature_importance(best_model, feature_names)
    medians = {col: round(float(X_train[col].median()), 4) for col in feature_names}

    artifact = {
        "model": best_model,
        "model_name": best_name,
        "feature_names": feature_names,
        "feature_labels_vi": FEATURE_LABELS_VI,
        "feature_medians": medians,
        "feature_importances": importances,
        "threshold": 0.50,
    }
    model_path = MODELS_DIR / "adherence_model.joblib"
    joblib.dump(artifact, model_path, compress=3)
    print(f"3) Đã lưu mô hình tốt nhất ({best_name}) -> {model_path}")

    chart_path = CHARTS_DIR / "ml1_adherence.png"
    plot_ml1_chart(comparison_rows, importances, best_name, chart_path)
    print(f"   -> Đã vẽ biểu đồ 300 DPI -> {chart_path}")

    section_data = {
        "best_algorithm": best_name,
        "dataset": "datasets/adherence_real.csv",
        "samples_total": int(len(X)),
        "samples_train": int(len(X_train)),
        "samples_test": int(len(X_test)),
        "validation_strategy": "5-Fold Stratified Cross-Validation + 20% Holdout Test",
        "leakage_check_passed": True,
        "comparison": comparison_rows,
        "top_features": importances[:10],
        "chart_file": "ml_service/charts/ml1_adherence.png",
        "model_file": "ml_service/models/adherence_model.joblib",
    }
    benchmark_card = {
        "id": "ml-1",
        "modelFile": "adherence_model.joblib",
        "displayName": "ML #1 · Dự đoán không tuân thủ",
        "algorithm": f"{best_name} (5-Fold CV vs LR / RF / XGB)",
        "primaryMetricLabel": "ROC-AUC",
        "primaryMetricValue": round(best_row["test_roc_auc"] * 100.0, 1),
        "primaryMetricDisplay": f"{best_row['test_roc_auc']:.3f}",
        "secondaryMetrics": [
            {"label": "F1-Score", "value": f"{best_row['test_f1']:.3f}"},
            {"label": "Độ nhạy Recall", "value": f"{best_row['test_recall'] * 100:.1f}%"},
        ],
        "chartPath": "ml_service/charts/ml1_adherence.png",
        "summary": "Đánh giá nguy cơ không tuân thủ dài hạn từ hồ sơ lâm sàng và số thuốc đang dùng.",
    }
    update_metrics_summary("ml1_adherence", section_data, benchmark_card)
    print("   -> Đã cập nhật models/metrics_summary.json")


if __name__ == "__main__":
    main()
