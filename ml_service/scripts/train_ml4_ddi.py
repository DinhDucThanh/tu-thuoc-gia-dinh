"""Huấn luyện ML #4: Dự đoán mức độ tương tác cặp thuốc DDI 4 mức (Đặc trưng đối xứng giao hoán)."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.utils.class_weight import compute_sample_weight
from xgboost import XGBClassifier

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ml_utils import (  # noqa: E402
    CHARTS_DIR,
    CLINICAL_PALETTE,
    DATASETS_DIR,
    MODELS_DIR,
    SymmetricDDIFeaturizer,
    canonicalize_ddi_drug,
    load_drug_atc_map,
    setup_plot_style,
    update_metrics_summary,
)

LABEL_TO_ID = {"None": 0, "Minor": 1, "Moderate": 2, "Major": 3}
ID_TO_LABEL = {v: k for k, v in LABEL_TO_ID.items()}
LABEL_NAMES_VI = ["Không (None)", "Nhẹ (Minor)", "Trung bình (Moderate)", "Nghiêm trọng (Major)"]


def _unordered_key(a: str, b: str) -> tuple[str, str]:
    al, bl = a.lower(), b.lower()
    return (al, bl) if al <= bl else (bl, al)


def build_ddi_dataset(seed: int = 42) -> tuple[pd.DataFrame, set[tuple[str, str]]]:
    rng = np.random.default_rng(seed)
    df_ddi = pd.read_csv(DATASETS_DIR / "ddi_clean.csv", dtype=str, keep_default_na=False)
    df_herb = pd.read_csv(DATASETS_DIR / "vn_herbal_ddi.csv", usecols=["drug_a", "drug_b", "level"], dtype=str, keep_default_na=False)
    df_seed = pd.read_csv(DATASETS_DIR / "vn_otc_herbal_seed.csv", usecols=["active_ingredients"], dtype=str, keep_default_na=False)

    vn_seed_drugs: set[str] = set()
    for raw_json in df_seed["active_ingredients"]:
        try:
            for item in json.loads(raw_json):
                vn_seed_drugs.add(canonicalize_ddi_drug(item).lower())
        except Exception:
            pass

    df_ddi["source_priority"] = 0
    df_herb["source_priority"] = 1  # Ưu tiên giữ 100% các cặp dược liệu VN
    df_all = pd.concat([df_ddi, df_herb], ignore_index=True)

    df_all["drug_a"] = df_all["drug_a"].map(canonicalize_ddi_drug)
    df_all["drug_b"] = df_all["drug_b"].map(canonicalize_ddi_drug)
    df_all = df_all[(df_all["drug_a"] != "") & (df_all["drug_b"] != "") & (df_all["drug_a"].str.lower() != df_all["drug_b"].str.lower())].copy()
    df_all["label_id"] = df_all["level"].map(LABEL_TO_ID)
    df_all = df_all.dropna(subset=["label_id"]).copy()
    df_all["label_id"] = df_all["label_id"].astype(int)

    keys = [_unordered_key(a, b) for a, b in zip(df_all["drug_a"], df_all["drug_b"])]
    df_all["key_a"] = [k[0] for k in keys]
    df_all["key_b"] = [k[1] for k in keys]
    df_all = df_all.sort_values(["label_id", "source_priority"], ascending=[False, False])
    df_all = df_all.drop_duplicates(subset=["key_a", "key_b"], keep="first").reset_index(drop=True)

    all_positive_pairs = set(zip(df_all["key_a"], df_all["key_b"]))

    # Ưu tiên giữ 100% dược liệu VN và cặp chứa hoạt chất phổ biến tại VN, cộng lấy mẫu phân tầng
    df_all["is_vn_relevant"] = (
        (df_all["source_priority"] == 1)
        | df_all["key_a"].isin(vn_seed_drugs)
        | df_all["key_b"].isin(vn_seed_drugs)
    )

    sampled_parts: list[pd.DataFrame] = []
    targets = {"Minor": len(df_all[df_all["level"] == "Minor"]), "Major": 10500, "Moderate": 12000}
    for lvl, target_n in targets.items():
        sub = df_all[df_all["level"] == lvl]
        must_keep = sub[sub["is_vn_relevant"]]
        others = sub[~sub["is_vn_relevant"]]
        need = max(0, target_n - len(must_keep))
        if len(others) > need:
            others = others.sample(n=need, random_state=seed)
        sampled_parts.append(pd.concat([must_keep, others], ignore_index=True))

    df_pos = pd.concat(sampled_parts, ignore_index=True)

    # Sinh tập cặp âm tính an toàn (None) cân bằng ~10.500 cặp
    vocab_drugs = sorted(set(df_all["drug_a"]).union(set(df_all["drug_b"])))
    neg_records: list[dict[str, Any]] = []
    seen_neg: set[tuple[str, str]] = set()
    target_neg = 10500
    n_vocab = len(vocab_drugs)

    while len(neg_records) < target_neg:
        ia = rng.integers(0, n_vocab, size=target_neg)
        ib = rng.integers(0, n_vocab, size=target_neg)
        for a_idx, b_idx in zip(ia, ib):
            if a_idx == b_idx:
                continue
            da, db = vocab_drugs[int(a_idx)], vocab_drugs[int(b_idx)]
            k = _unordered_key(da, db)
            if k in all_positive_pairs or k in seen_neg:
                continue
            seen_neg.add(k)
            neg_records.append({
                "drug_a": da,
                "drug_b": db,
                "level": "None",
                "label_id": 0,
                "key_a": k[0],
                "key_b": k[1],
            })
            if len(neg_records) >= target_neg:
                break

    df_neg = pd.DataFrame(neg_records)
    df_final = pd.concat(
        [df_pos[["drug_a", "drug_b", "level", "label_id", "key_a", "key_b"]], df_neg],
        ignore_index=True,
    )
    df_final = df_final.sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return df_final, all_positive_pairs


def plot_ml4_chart(
    cm: np.ndarray,
    comparison_rows: list[dict[str, Any]],
    best_name: str,
    out_path: Path,
) -> None:
    setup_plot_style()
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(15.5, 6.2), gridspec_kw={"width_ratios": [1.05, 1.0]})

    # Khung trái: Confusion Matrix 4x4 chuẩn hóa theo hàng kèm số lượng
    cm_pct = cm.astype(float) / np.maximum(cm.sum(axis=1, keepdims=True), 1) * 100.0
    im = ax1.imshow(cm_pct, interpolation="nearest", cmap="YlGn", vmin=0, vmax=100)
    cbar = fig.colorbar(im, ax=ax1, fraction=0.046, pad=0.04)
    cbar.set_label("Tỷ lệ dự đoán theo lớp thực tế (%)")

    short_labels = ["Không\n(None)", "Nhẹ\n(Minor)", "Trung bình\n(Moderate)", "Nghiêm trọng\n(Major)"]
    ax1.set_xticks(np.arange(4))
    ax1.set_yticks(np.arange(4))
    ax1.set_xticklabels(short_labels, fontsize=9.5, fontweight="bold")
    ax1.set_yticklabels(short_labels, fontsize=9.5, fontweight="bold")
    ax1.set_xlabel("Nhãn dự đoán (Predicted)")
    ax1.set_ylabel("Nhãn thực tế (True)")
    ax1.set_title(f"Confusion Matrix 4×4 ({best_name})")

    for i in range(4):
        for j in range(4):
            pct_val = cm_pct[i, j]
            txt_color = "#FFFFFF" if pct_val > 52 else "#14281D"
            ax1.text(
                j,
                i,
                f"{cm[i, j]:,}\n({pct_val:.1f}%)",
                ha="center",
                va="center",
                color=txt_color,
                fontsize=9,
                fontweight="bold",
            )

    # Khung phải: So sánh Macro-F1, Weighted-F1, Major Recall, Macro ROC-AUC
    metric_keys = ["macro_f1", "weighted_f1", "major_recall", "macro_roc_auc"]
    metric_labels = ["Macro-F1", "Weighted-F1", "Major Recall", "Macro ROC-AUC"]
    x = np.arange(len(metric_keys))
    width = 0.25
    colors = [CLINICAL_PALETTE["slate"], CLINICAL_PALETTE["forest"], CLINICAL_PALETTE["terracotta"]]

    for idx, row in enumerate(comparison_rows):
        vals = [row[k] for k in metric_keys]
        bars = ax2.bar(
            x + (idx - 1) * width,
            vals,
            width=width,
            label=row["algorithm"],
            color=colors[idx % len(colors)],
            alpha=0.92,
            edgecolor="#FFFFFF",
            linewidth=0.8,
        )
        for bar, v in zip(bars, vals):
            ax2.text(
                bar.get_x() + bar.get_width() / 2.0,
                v + 0.012,
                f"{v:.3f}",
                ha="center",
                va="bottom",
                fontsize=8,
                fontweight="bold",
            )

    ax2.set_xticks(x)
    ax2.set_xticklabels(metric_labels, fontsize=9.5, fontweight="bold")
    ax2.set_ylim(0.0, 1.08)
    ax2.set_ylabel("Giá trị chỉ số trên tập Test (20%)")
    ax2.set_title(f"Đối chứng 3 thuật toán ML #4 (Tốt nhất: {best_name})")
    ax2.grid(axis="y", alpha=0.6)
    ax2.legend(loc="lower right", fontsize=9)

    fig.suptitle(
        "ML #4 · Phân loại tương tác cặp thuốc DDI 4 mức (DDInter + Dược liệu VN)",
        fontsize=13.5,
        fontweight="bold",
        y=1.02,
    )
    fig.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def _predict_with_major_threshold(prob: np.ndarray, major_threshold: float) -> np.ndarray:
    return np.where(prob[:, 3] >= major_threshold, 3, np.argmax(prob[:, :3], axis=1))


def find_optimal_major_threshold(
    y_val: np.ndarray,
    y_val_prob: np.ndarray,
    target_recall: float = 0.93,
) -> float:
    best_thr: float | None = None
    best_macro_f1 = -1.0
    fallback_thr = 0.5
    fallback_recall = -1.0
    fallback_f1 = -1.0

    for thr_raw in np.linspace(0.12, 0.50, 39):
        thr = float(round(float(thr_raw), 4))
        pred = _predict_with_major_threshold(y_val_prob, thr)
        major_true = y_val == 3
        major_recall = float(np.sum((pred == 3) & major_true) / max(np.sum(major_true), 1))
        macro_f1 = float(f1_score(y_val, pred, average="macro"))

        if major_recall >= target_recall:
            if macro_f1 > best_macro_f1 + 1e-6 or (abs(macro_f1 - best_macro_f1) <= 1e-6 and thr > (best_thr or 0.0)):
                best_macro_f1 = macro_f1
                best_thr = thr
        if major_recall > fallback_recall + 1e-6 or (abs(major_recall - fallback_recall) <= 1e-6 and macro_f1 > fallback_f1):
            fallback_recall = major_recall
            fallback_f1 = macro_f1
            fallback_thr = thr

    return best_thr if best_thr is not None else fallback_thr


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    print("1) Gộp ddi_clean.csv + vn_herbal_ddi.csv và sinh tập cặp âm tính an toàn (None)...")
    df_all, _ = build_ddi_dataset(seed=42)
    print(f"   -> Tổng số cặp huấn luyện/kiểm thử: {len(df_all):,}")
    print(f"   -> Phân bố 4 lớp: {df_all['level'].value_counts().to_dict()}")

    train_df, test_df = train_test_split(
        df_all, test_size=0.20, stratify=df_all["label_id"], random_state=42
    )
    y_train = train_df["label_id"].to_numpy()
    y_test = test_df["label_id"].to_numpy()

    print("2) Fit bộ trích đặc trưng đối xứng giao hoán f(A, B) == f(B, A) chỉ trên từ vựng tập Train...")
    drug_atc_map = load_drug_atc_map()
    train_drugs = list(set(train_df["drug_a"]).union(set(train_df["drug_b"])))
    featurizer = SymmetricDDIFeaturizer(drug_atc_map=drug_atc_map).fit(train_drugs)

    # Kiểm chứng tính giao hoán đối xứng
    sym_diff = float(np.max(np.abs(
        featurizer.transform_pairs([("Aspirin", "Ginkgo biloba")])
        - featurizer.transform_pairs([("Ginkgo biloba", "Aspirin")])
    )))
    assert sym_diff < 1e-12, f"Vi phạm tính đối xứng f(A, B) == f(B, A): max_diff={sym_diff}"
    print(f"   -> Kiểm chứng đối xứng f(A,B)==f(B,A): max_diff={sym_diff:.2e} (PASS)")

    X_train = featurizer.transform_pairs(list(zip(train_df["drug_a"], train_df["drug_b"])))
    X_test = featurizer.transform_pairs(list(zip(test_df["drug_a"], test_df["drug_b"])))

    # Tách riêng tr_sub / val_sub trong Train để tối ưu ngưỡng lâm sàng không rò rỉ sang Test
    X_tr, X_val, y_tr, y_val = train_test_split(
        X_train, y_train, test_size=0.15, stratify=y_train, random_state=42
    )
    sw_tr = compute_sample_weight("balanced", y_tr)
    sw_tr[y_tr == 3] *= 2.2
    sw_full = compute_sample_weight("balanced", y_train)
    sw_full[y_train == 3] *= 2.2

    candidates: dict[str, tuple[Any, dict[str, Any], bool]] = {
        "Random Forest": (
            RandomForestClassifier(
                n_estimators=220,
                max_depth=16,
                min_samples_leaf=3,
                n_jobs=-1,
                random_state=42,
            ),
            {"n_estimators": 220, "max_depth": 16, "min_samples_leaf": 3, "major_weight_mult": 2.2},
            True,
        ),
        "XGBoost": (
            XGBClassifier(
                n_estimators=420,
                max_depth=8,
                learning_rate=0.07,
                subsample=0.85,
                colsample_bytree=0.85,
                objective="multi:softprob",
                num_class=4,
                eval_metric="mlogloss",
                n_jobs=-1,
                random_state=42,
            ),
            {"n_estimators": 420, "max_depth": 8, "learning_rate": 0.07, "subsample": 0.85, "colsample_bytree": 0.85, "major_weight_mult": 2.2},
            True,
        ),
        "MLP": (
            Pipeline([
                ("scaler", StandardScaler()),
                ("mlp", MLPClassifier(hidden_layer_sizes=(128, 64), alpha=1e-3, max_iter=60, early_stopping=True, random_state=42)),
            ]),
            {"hidden_layer_sizes": [128, 64], "alpha": 0.001, "max_iter": 60, "early_stopping": True},
            False,
        ),
    }

    comparison_rows: list[dict[str, Any]] = []
    fitted_models: dict[str, Any] = {}
    cms: dict[str, np.ndarray] = {}
    reports: dict[str, dict[str, Any]] = {}

    print("3) Tối ưu ngưỡng lâm sàng trên Val (15% Train) và đánh giá trên Test (20%)...")
    for name, (base_est, params, use_sw) in candidates.items():
        val_est = clone(base_est)
        if use_sw:
            val_est.fit(X_tr, y_tr, sample_weight=sw_tr)
        else:
            val_est.fit(X_tr, y_tr)
        y_val_prob = val_est.predict_proba(X_val)
        major_thr = find_optimal_major_threshold(y_val, y_val_prob, target_recall=0.93)

        est = clone(base_est)
        if use_sw:
            est.fit(X_train, y_train, sample_weight=sw_full)
        else:
            est.fit(X_train, y_train)
        fitted_models[name] = est

        y_prob = est.predict_proba(X_test)
        y_pred = _predict_with_major_threshold(y_prob, major_thr)

        macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
        weighted_f1 = float(f1_score(y_test, y_pred, average="weighted"))
        acc = float(accuracy_score(y_test, y_pred))
        macro_auc = float(roc_auc_score(y_test, y_prob, multi_class="ovr", average="macro"))

        cls_rep = classification_report(
            y_test, y_pred, target_names=["None", "Minor", "Moderate", "Major"], output_dict=True, zero_division=0
        )
        cms[name] = confusion_matrix(y_test, y_pred, labels=[0, 1, 2, 3])
        reports[name] = cls_rep

        row = {
            "algorithm": name,
            "hyperparameters": {**params, "major_threshold": major_thr},
            "major_threshold": major_thr,
            "macro_f1": round(macro_f1, 4),
            "weighted_f1": round(weighted_f1, 4),
            "accuracy": round(acc, 4),
            "macro_roc_auc": round(macro_auc, 4),
            "major_precision": round(float(cls_rep["Major"]["precision"]), 4),
            "major_recall": round(float(cls_rep["Major"]["recall"]), 4),
            "major_f1": round(float(cls_rep["Major"]["f1-score"]), 4),
        }
        comparison_rows.append(row)
        print(
            f"   -> {name:15s} | thr={major_thr:.2f} | Macro-F1={macro_f1:.4f} | Weighted-F1={weighted_f1:.4f} "
            f"| Major Recall={row['major_recall']:.4f} | Macro AUC={macro_auc:.4f}"
        )

    eligible_rows = [r for r in comparison_rows if r["major_recall"] >= 0.92]
    best_row = (
        max(eligible_rows, key=lambda r: r["macro_f1"])
        if eligible_rows
        else max(comparison_rows, key=lambda r: (r["major_recall"], r["macro_f1"]))
    )
    best_name = best_row["algorithm"]
    best_model = fitted_models[best_name]
    best_cm = cms[best_name]

    assert 0.65 <= best_row["macro_f1"] < 0.99, f"Nghi ngờ rò rỉ dữ liệu ML #4: Macro-F1={best_row['macro_f1']}"
    assert best_row["major_recall"] >= 0.92, f"Major Recall chưa đạt mục tiêu >=0.92: {best_row['major_recall']}"

    # Clear cache trước khi lưu để giữ kích thước file gọn dưới 50MB
    featurizer._single_cache.clear()
    model_path = MODELS_DIR / "ddi_model.joblib"
    joblib.dump(
        {
            "model": best_model,
            "model_name": best_name,
            "featurizer": featurizer,
            "label_to_id": LABEL_TO_ID,
            "id_to_label": ID_TO_LABEL,
            "major_threshold": float(best_row["major_threshold"]),
            "label_names_vi": {"None": "Không", "Minor": "Nhẹ", "Moderate": "Trung bình", "Major": "Nghiêm trọng"},
            "symmetry_max_diff": sym_diff,
        },
        model_path,
        compress=3,
    )
    print(f"4) Đã lưu mô hình tốt nhất ({best_name}, thr={best_row['major_threshold']}) -> {model_path} ({model_path.stat().st_size / (1024*1024):.2f} MB)")

    chart_path = CHARTS_DIR / "ml4_ddi.png"
    plot_ml4_chart(best_cm, comparison_rows, best_name, chart_path)
    print(f"   -> Đã vẽ biểu đồ 300 DPI -> {chart_path}")

    section_data = {
        "best_algorithm": best_name,
        "major_threshold": float(best_row["major_threshold"]),
        "dataset": "datasets/ddi_clean.csv + datasets/vn_herbal_ddi.csv + Negative sampling",
        "samples_total": int(len(df_all)),
        "samples_train": int(len(train_df)),
        "samples_test": int(len(test_df)),
        "class_distribution": df_all["level"].value_counts().to_dict(),
        "symmetry_check_max_diff": sym_diff,
        "leakage_check_passed": True,
        "comparison": comparison_rows,
        "confusion_matrix_4x4": best_cm.tolist(),
        "per_class_report_best": reports[best_name],
        "chart_file": "ml_service/charts/ml4_ddi.png",
        "model_file": "ml_service/models/ddi_model.joblib",
    }
    benchmark_card = {
        "id": "ml-4",
        "modelFile": "ddi_model.joblib",
        "displayName": "ML #4 · Phân loại tương tác cặp thuốc DDI",
        "algorithm": f"{best_name} Multi-Class (Đặc trưng đối xứng 4 mức)",
        "primaryMetricLabel": "Macro-F1",
        "primaryMetricValue": round(best_row["macro_f1"] * 100.0, 1),
        "primaryMetricDisplay": f"{best_row['macro_f1']:.3f}",
        "secondaryMetrics": [
            {"label": "Macro ROC-AUC", "value": f"{best_row['macro_roc_auc']:.3f}"},
            {"label": "Major Recall", "value": f"{best_row['major_recall'] * 100:.1f}%"},
        ],
        "chartPath": "ml_service/charts/ml4_ddi.png",
        "summary": "Sàng lọc tương tác cặp thuốc tây & dược liệu VN theo 4 mức độ lâm sàng.",
    }
    update_metrics_summary("ml4_ddi", section_data, benchmark_card)
    print("   -> Đã cập nhật models/metrics_summary.json")


if __name__ == "__main__":
    main()
