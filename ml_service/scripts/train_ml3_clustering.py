"""Huấn luyện ML #3: Phân cụm 4 nhóm hành vi tuân thủ 30 ngày (Elbow + Silhouette + K-Means vs Agglomerative + PCA)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import calinski_harabasz_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import StandardScaler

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
    "adherence_rate_30d": "Tỷ lệ tuân thủ 30 ngày",
    "on_time_rate_30d": "Tỷ lệ uống đúng giờ",
    "delayed_rate_30d": "Tỷ lệ uống trễ giờ",
    "morning_miss_rate": "Tỷ lệ quên buổi sáng",
    "noon_excess_miss": "Mức tăng quên buổi trưa",
    "evening_miss_rate": "Tỷ lệ quên buổi tối",
    "weekend_miss_rate": "Tỷ lệ quên cuối tuần",
    "weekend_excess_miss": "Mức tăng quên cuối tuần",
    "max_missed_streak_30d": "Chuỗi quên dài nhất (30 ngày)",
    "cascade_miss_rate": "Tỷ lệ quên dây chuyền",
}

CLUSTER_META: dict[str, dict[str, str]] = {
    "stable": {
        "label_vi": "Tuân thủ đều",
        "summary_vi": "Uống thuốc đều đặn đúng giờ, hiếm khi bỏ cữ hoặc để xảy ra chuỗi quên.",
        "color": CLINICAL_PALETTE["forest"],
    },
    "noon_forgetter": {
        "label_vi": "Hay quên buổi trưa",
        "summary_vi": "Dễ bỏ sót cữ uống trưa do bận sinh hoạt/làm việc; cần nhắc lịch khung 11h30–13h00.",
        "color": CLINICAL_PALETTE["amber"],
    },
    "weekend_skipper": {
        "label_vi": "Hay bỏ cữ cuối tuần",
        "summary_vi": "Thường lệch giờ hoặc quên cữ vào Thứ 7/Chủ nhật khi thay đổi nhịp sinh hoạt.",
        "color": CLINICAL_PALETTE["slate"],
    },
    "dropout_risk": {
        "label_vi": "Nguy cơ bỏ liệu trình",
        "summary_vi": "Tỷ lệ bỏ liều cao, hay quên dây chuyền nhiều cữ liên tiếp; cần người thân theo sát.",
        "color": CLINICAL_PALETTE["terracotta"],
    },
}


def _max_streak(missed_series: pd.Series) -> int:
    max_s = 0
    cur = 0
    for v in missed_series:
        if int(v) == 1:
            cur += 1
            if cur > max_s:
                max_s = cur
        else:
            cur = 0
    return max_s


def build_30d_patient_profiles() -> pd.DataFrame:
    df = pd.read_csv(DATASETS_DIR / "longitudinal_90d.csv")
    df30 = df[df["day_idx"] <= 30].copy()
    slot_order = {"morning": 0, "noon": 1, "evening": 2}
    df30["slot_order"] = df30["time_slot"].map(slot_order).astype(int)
    df30 = df30.sort_values(["patient_id", "day_idx", "slot_order"]).reset_index(drop=True)

    df30["is_on_time"] = (df30["adherence_status"] == "on_time").astype(float)
    df30["is_delayed"] = (df30["adherence_status"] == "delayed").astype(float)

    base = df30.groupby("patient_id").agg(
        overall_miss_rate=("missed", "mean"),
        on_time_rate_30d=("is_on_time", "mean"),
        delayed_rate_30d=("is_delayed", "mean"),
        max_missed_streak_30d=("missed", _max_streak),
    )
    base["adherence_rate_30d"] = 1.0 - base["overall_miss_rate"]

    slot_rates = df30.pivot_table(index="patient_id", columns="time_slot", values="missed", aggfunc="mean")
    wk_rates = df30.pivot_table(index="patient_id", columns="is_weekend", values="missed", aggfunc="mean")
    casc = df30[df30["prev_dose_missed"] == 1].groupby("patient_id")["missed"].mean()

    profiles = pd.DataFrame(index=base.index)
    profiles["adherence_rate_30d"] = base["adherence_rate_30d"]
    profiles["on_time_rate_30d"] = base["on_time_rate_30d"]
    profiles["delayed_rate_30d"] = base["delayed_rate_30d"]
    profiles["morning_miss_rate"] = slot_rates.get("morning", base["overall_miss_rate"]).fillna(base["overall_miss_rate"])
    noon_rate = slot_rates.get("noon", np.nan)
    profiles["noon_excess_miss"] = np.where(
        noon_rate.notna(),
        np.maximum(0.0, noon_rate.fillna(0.0) - profiles["morning_miss_rate"]),
        0.0,
    )
    profiles["evening_miss_rate"] = slot_rates.get("evening", base["overall_miss_rate"]).fillna(base["overall_miss_rate"])
    weekday_rate = wk_rates.get(0, base["overall_miss_rate"]).fillna(base["overall_miss_rate"])
    profiles["weekend_miss_rate"] = wk_rates.get(1, base["overall_miss_rate"]).fillna(base["overall_miss_rate"])
    profiles["weekend_excess_miss"] = np.maximum(0.0, profiles["weekend_miss_rate"] - weekday_rate)
    profiles["max_missed_streak_30d"] = base["max_missed_streak_30d"].astype(float)
    profiles["cascade_miss_rate"] = casc.reindex(base.index).fillna(base["overall_miss_rate"])

    feature_names = list(FEATURE_LABELS_VI.keys())
    return profiles[feature_names].astype(np.float32)


def assign_bijective_cluster_names(
    profiles_df: pd.DataFrame,
    labels: np.ndarray,
) -> tuple[dict[int, str], dict[int, dict[str, Any]]]:
    """Ánh xạ 1-1 bốn cụm sang 4 nhãn y khoa tiếng Việt dựa trên tâm cụm."""
    tmp = profiles_df.copy()
    tmp["cluster_id"] = labels
    means = tmp.groupby("cluster_id").mean()

    # Chuẩn hóa Z-score trên các tâm cụm để so sánh giữa excess trưa và excess cuối tuần
    noon_std = float(means["noon_excess_miss"].std()) or 1.0
    wk_std = float(means["weekend_excess_miss"].std()) or 1.0
    z_noon = (means["noon_excess_miss"] - means["noon_excess_miss"].mean()) / noon_std
    z_wk = (means["weekend_excess_miss"] - means["weekend_excess_miss"].mean()) / wk_std

    cids = list(means.index)
    stable_cid = int(means["adherence_rate_30d"].idxmax())
    rem = [c for c in cids if c != stable_cid]

    dropout_cid = int(means.loc[rem, "adherence_rate_30d"].idxmin())
    mid = [c for c in rem if c != dropout_cid]

    # Trong 2 cụm trung gian, chọn cụm nổi trội quên trưa vs nổi trội bỏ cuối tuần
    mid_scores = {c: float(z_noon[c] - z_wk[c]) for c in mid}
    noon_cid = max(mid, key=lambda c: mid_scores[c])
    wk_cid = [c for c in mid if c != noon_cid][0]

    code_map = {
        stable_cid: "stable",
        noon_cid: "noon_forgetter",
        wk_cid: "weekend_skipper",
        dropout_cid: "dropout_risk",
    }
    assert len(set(code_map.values())) == 4

    cluster_info: dict[int, dict[str, Any]] = {}
    counts = pd.Series(labels).value_counts().to_dict()
    for cid, code in code_map.items():
        meta = CLUSTER_META[code]
        cluster_info[cid] = {
            "cluster_id": int(cid),
            "code": code,
            "label_vi": meta["label_vi"],
            "summary_vi": meta["summary_vi"],
            "color": meta["color"],
            "patient_count": int(counts.get(cid, 0)),
            "adherence_rate_pct": round(float(means.loc[cid, "adherence_rate_30d"]) * 100.0, 2),
            "noon_excess_pct": round(float(means.loc[cid, "noon_excess_miss"]) * 100.0, 2),
            "weekend_miss_pct": round(float(means.loc[cid, "weekend_miss_rate"]) * 100.0, 2),
            "max_streak_mean": round(float(means.loc[cid, "max_missed_streak_30d"]), 2),
        }
    return code_map, cluster_info


def plot_ml3_chart(
    k_table: list[dict[str, Any]],
    X_pca: np.ndarray,
    labels: np.ndarray,
    cluster_info: dict[int, dict[str, Any]],
    centroids_pca: np.ndarray,
    explained_var: tuple[float, float],
    out_path: Path,
) -> None:
    setup_plot_style()
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(15, 6), gridspec_kw={"width_ratios": [1.0, 1.15]})

    ks = [r["k"] for r in k_table]
    inertias = [r["kmeans_inertia"] for r in k_table]
    km_sil = [r["kmeans_silhouette"] for r in k_table]
    agg_sil = [r["agg_silhouette"] for r in k_table]

    # Khung trái: Elbow Method + Silhouette Analysis
    l1 = ax1.plot(ks, inertias, marker="o", color=CLINICAL_PALETTE["forest"], linewidth=2.2, label="Elbow Inertia (K-Means)")
    ax1.set_xlabel("Số cụm k")
    ax1.set_ylabel("Within-Cluster Sum of Squares (Inertia)", color=CLINICAL_PALETTE["forest"])
    ax1.tick_params(axis="y", labelcolor=CLINICAL_PALETTE["forest"])
    ax1.axvline(4, color=CLINICAL_PALETTE["terracotta"], linestyle="--", linewidth=1.6, label="Chọn k = 4 cụm")
    ax1.set_xticks(ks)
    ax1.grid(True, alpha=0.55)

    ax1_r = ax1.twinx()
    l2 = ax1_r.plot(ks, km_sil, marker="s", color=CLINICAL_PALETTE["terracotta"], linewidth=2.0, label="Silhouette (K-Means)")
    l3 = ax1_r.plot(ks, agg_sil, marker="^", linestyle=":", color=CLINICAL_PALETTE["slate"], linewidth=1.8, label="Silhouette (Agglomerative)")
    ax1_r.set_ylabel("Silhouette Score", color=CLINICAL_PALETTE["terracotta"])
    ax1_r.tick_params(axis="y", labelcolor=CLINICAL_PALETTE["terracotta"])
    ax1_r.set_ylim(0.10, max(max(km_sil), max(agg_sil)) + 0.12)

    lines = l1 + l2 + l3
    labels_leg = [l.get_label() for l in lines] + ["Chọn k = 4 cụm"]
    ax1.legend(lines + [ax1.get_lines()[-1]], labels_leg, loc="upper right", fontsize=8.5)
    ax1.set_title("Elbow Method & Silhouette Analysis (k = 2..8)")

    # Khung phải: Phân cụm PCA 2D
    for cid, info in sorted(cluster_info.items()):
        mask = labels == cid
        ax2.scatter(
            X_pca[mask, 0],
            X_pca[mask, 1],
            s=22,
            alpha=0.72,
            color=info["color"],
            edgecolors="#FFFFFF",
            linewidth=0.35,
            label=f"{info['label_vi']} (n={info['patient_count']}, {info['adherence_rate_pct']:.1f}%)",
        )
    ax2.scatter(
        centroids_pca[:, 0],
        centroids_pca[:, 1],
        s=210,
        marker="*",
        color="#14281D",
        edgecolors="#FFFFFF",
        linewidth=1.2,
        zorder=5,
        label="Tâm cụm (Centroid)",
    )
    ax2.set_xlabel(f"Thành phần chính PC1 ({explained_var[0] * 100:.1f}% phương sai)")
    ax2.set_ylabel(f"Thành phần chính PC2 ({explained_var[1] * 100:.1f}% phương sai)")
    ax2.set_title("Không gian phân cụm hành vi tuân thủ 30 ngày (PCA 2D)")
    ax2.legend(loc="best", fontsize=8.5)
    ax2.grid(True, alpha=0.55)

    fig.suptitle(
        "ML #3 · Phân cụm 4 nhóm hành vi tuân thủ (2.000 bệnh nhân · 30 ngày đầu)",
        fontsize=13.5,
        fontweight="bold",
        y=1.02,
    )
    fig.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)

    print("1) Tổng hợp hồ sơ hành vi 30 ngày của 2.000 bệnh nhân...")
    profiles_df = build_30d_patient_profiles()
    feature_names = list(profiles_df.columns)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(profiles_df.to_numpy(dtype=np.float64))

    print("2) Chạy Elbow Method & Silhouette Analysis (k = 2..8): K-Means vs Agglomerative...")
    k_table: list[dict[str, Any]] = []
    km4_model: KMeans | None = None
    agg4_labels: np.ndarray | None = None

    for k in range(2, 9):
        km = KMeans(n_clusters=k, n_init=25, random_state=42)
        km_labels = km.fit_predict(X_scaled)
        agg = AgglomerativeClustering(n_clusters=k, linkage="ward")
        agg_labels = agg.fit_predict(X_scaled)

        row = {
            "k": k,
            "kmeans_inertia": round(float(km.inertia_), 2),
            "kmeans_silhouette": round(float(silhouette_score(X_scaled, km_labels)), 4),
            "kmeans_calinski_harabasz": round(float(calinski_harabasz_score(X_scaled, km_labels)), 2),
            "kmeans_davies_bouldin": round(float(davies_bouldin_score(X_scaled, km_labels)), 4),
            "agg_silhouette": round(float(silhouette_score(X_scaled, agg_labels)), 4),
            "agg_calinski_harabasz": round(float(calinski_harabasz_score(X_scaled, agg_labels)), 2),
            "agg_davies_bouldin": round(float(davies_bouldin_score(X_scaled, agg_labels)), 4),
        }
        k_table.append(row)
        print(
            f"   -> k={k}: KM_Sil={row['kmeans_silhouette']:.4f} (Inertia={row['kmeans_inertia']:,.1f}) "
            f"| Agg_Sil={row['agg_silhouette']:.4f}"
        )
        if k == 4:
            km4_model = km
            agg4_labels = agg_labels

    assert km4_model is not None and agg4_labels is not None
    km4_labels = km4_model.labels_
    code_map, cluster_info = assign_bijective_cluster_names(profiles_df, km4_labels)

    pca = PCA(n_components=2, random_state=42)
    X_pca = pca.fit_transform(X_scaled)
    centroids_pca = pca.transform(km4_model.cluster_centers_)
    pca_var = (float(pca.explained_variance_ratio_[0]), float(pca.explained_variance_ratio_[1]))
    total_pca_var = round(sum(pca_var) * 100.0, 2)

    k4_row = next(r for r in k_table if r["k"] == 4)
    print("\n   === Hồ sơ 4 cụm hành vi y khoa (k=4, K-Means) ===")
    for cid, info in sorted(cluster_info.items()):
        print(
            f"   Cụm {cid} [{info['label_vi']}]: n={info['patient_count']}, "
            f"tuân thủ={info['adherence_rate_pct']}%, tăng quên trưa={info['noon_excess_pct']}%, "
            f"quên cuối tuần={info['weekend_miss_pct']}%"
        )

    medians = {col: round(float(profiles_df[col].median()), 4) for col in feature_names}
    model_path = MODELS_DIR / "behavior_cluster.joblib"
    joblib.dump(
        {
            "scaler": scaler,
            "kmeans": km4_model,
            "pca": pca,
            "feature_names": feature_names,
            "feature_labels_vi": FEATURE_LABELS_VI,
            "feature_medians": medians,
            "code_map": code_map,
            "cluster_info": cluster_info,
            "elbow_silhouette_table": k_table,
            "pca_explained_variance_pct": total_pca_var,
        },
        model_path,
        compress=3,
    )
    print(f"3) Đã lưu behavior_cluster.joblib -> {model_path}")

    chart_path = CHARTS_DIR / "ml3_clustering.png"
    plot_ml3_chart(k_table, X_pca, km4_labels, cluster_info, centroids_pca, pca_var, chart_path)
    print(f"   -> Đã vẽ biểu đồ 300 DPI -> {chart_path}")

    section_data = {
        "best_algorithm": "K-Means (k = 4, StandardScaler + PCA 2D)",
        "dataset": "datasets/longitudinal_90d.csv (30 ngày đầu · 2.000 bệnh nhân)",
        "k_selected": 4,
        "pca_explained_variance_pct": total_pca_var,
        "k_analysis": k_table,
        "comparison_k4": [
            {
                "algorithm": "K-Means (k=4)",
                "hyperparameters": {"n_clusters": 4, "n_init": 25, "random_state": 42},
                "silhouette_score": k4_row["kmeans_silhouette"],
                "calinski_harabasz": k4_row["kmeans_calinski_harabasz"],
                "davies_bouldin": k4_row["kmeans_davies_bouldin"],
                "inertia": k4_row["kmeans_inertia"],
            },
            {
                "algorithm": "Agglomerative Clustering (k=4, Ward)",
                "hyperparameters": {"n_clusters": 4, "linkage": "ward"},
                "silhouette_score": k4_row["agg_silhouette"],
                "calinski_harabasz": k4_row["agg_calinski_harabasz"],
                "davies_bouldin": k4_row["agg_davies_bouldin"],
                "inertia": None,
            },
        ],
        "cluster_profiles": list(cluster_info.values()),
        "chart_file": "ml_service/charts/ml3_clustering.png",
        "model_file": "ml_service/models/behavior_cluster.joblib",
    }
    benchmark_card = {
        "id": "ml-3",
        "modelFile": "behavior_cluster.joblib",
        "displayName": "ML #3 · Phân cụm 4 nhóm hành vi",
        "algorithm": "K-Means (k=4, Elbow + Silhouette vs Agglomerative)",
        "primaryMetricLabel": "Silhouette",
        "primaryMetricValue": round(k4_row["kmeans_silhouette"] * 100.0, 1),
        "primaryMetricDisplay": f"{k4_row['kmeans_silhouette']:.3f}",
        "secondaryMetrics": [
            {"label": "Số cụm", "value": "4 nhóm"},
            {"label": "Phương sai PCA", "value": f"{total_pca_var:.1f}%"},
        ],
        "chartPath": "ml_service/charts/ml3_clustering.png",
        "summary": "Phân nhóm bệnh nhân: Tuân thủ đều, Hay quên buổi trưa, Hay bỏ cữ cuối tuần, Nguy cơ bỏ liệu trình.",
    }
    update_metrics_summary("ml3_clustering", section_data, benchmark_card)
    print("   -> Đã cập nhật models/metrics_summary.json")


if __name__ == "__main__":
    main()
