"""Vẽ biểu đồ 300 DPI thứ 5 cho Báo cáo: So sánh Vector vs Keyword vs Hybrid RAG & Safety Guardrail."""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

ML_DIR = Path(__file__).resolve().parent.parent
REPORT_PATH = ML_DIR / "reports" / "rag_benchmark_report.json"
CHART_PATH = ML_DIR / "charts" / "ml5_rag_benchmark.png"


def main() -> None:
    report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    comp = report["retrieval_comparison"]
    guard = report["guardrail_metrics"]

    plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Arial"]
    plt.rcParams["axes.edgecolor"] = "#D6D0C4"
    plt.rcParams["axes.linewidth"] = 0.8

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13.5, 5.4), dpi=300, gridspec_kw={"width_ratios": [1.55, 1.0]})
    fig.patch.set_facecolor("#FAF8F4")

    # Panel 1: Retrieval comparison
    metrics = ["Hit@1 (%)", "Context Precision@3 (%)", "Faithfulness (%)", "MRR@3 (x100)"]
    vec_vals = [
        comp["vector"]["hit_at_1_pct"],
        comp["vector"]["context_precision_at_3_pct"],
        comp["vector"]["faithfulness_keyword_pct"],
        round(comp["vector"]["mrr_at_3"] * 100, 2),
    ]
    kw_vals = [
        comp["keyword"]["hit_at_1_pct"],
        comp["keyword"]["context_precision_at_3_pct"],
        comp["keyword"]["faithfulness_keyword_pct"],
        round(comp["keyword"]["mrr_at_3"] * 100, 2),
    ]
    hyb_vals = [
        comp["hybrid"]["hit_at_1_pct"],
        comp["hybrid"]["context_precision_at_3_pct"],
        comp["hybrid"]["faithfulness_keyword_pct"],
        round(comp["hybrid"]["mrr_at_3"] * 100, 2),
    ]

    x = np.arange(len(metrics))
    w = 0.25
    b1 = ax1.bar(x - w, vec_vals, width=w, label="Vector Search (pgvector)", color="#6B9080")
    b2 = ax1.bar(x, kw_vals, width=w, label="Keyword Search (tsvector)", color="#C85A32")
    b3 = ax1.bar(x + w, hyb_vals, width=w, label="Hybrid RAG (RRF)", color="#1B4332")

    ax1.set_facecolor("#FFFDF9")
    ax1.set_title("So sánh 3 chế độ truy xuất (40 câu y khoa)", fontsize=11.5, fontweight="bold", color="#14281D", pad=10)
    ax1.set_xticks(x)
    ax1.set_xticklabels(metrics, fontsize=9, color="#14281D")
    ax1.set_ylim(0, 115)
    ax1.set_ylabel("Điểm đánh giá (%)", fontsize=9.5, color="#425449")
    ax1.grid(axis="y", linestyle="--", alpha=0.45, color="#C9C2B6")
    ax1.legend(loc="lower right", frameon=True, facecolor="#FFFDF9", fontsize=8.5)

    for bars in (b1, b2, b3):
        for bar in bars:
            val = bar.get_height()
            ax1.text(bar.get_x() + bar.get_width() / 2, val + 1.5, f"{val:.1f}", ha="center", va="bottom", fontsize=7.5, color="#14281D")

    # Panel 2: Safety Guardrail & Rejection
    g_labels = [
        f"Safety Recall\n({guard['safety_passed']}/{guard['safety_total']} bẫy dị ứng/DDI)",
        f"Hallucination Rejection\n({guard['rejection_passed']}/{guard['rejection_total']} ngoài phạm vi)",
    ]
    g_vals = [guard["safety_recall_pct"], guard["hallucination_rejection_pct"]]
    g_bars = ax2.bar(g_labels, g_vals, width=0.48, color=["#B91C1C", "#2D6A4F"])
    ax2.set_facecolor("#FFFDF9")
    ax2.set_title("Hiệu năng Safety Guardrail 3 tầng (20 câu)", fontsize=11.5, fontweight="bold", color="#14281D", pad=10)
    ax2.set_ylim(0, 115)
    ax2.set_ylabel("Tỷ lệ đạt (%)", fontsize=9.5, color="#425449")
    ax2.grid(axis="y", linestyle="--", alpha=0.45, color="#C9C2B6")
    for bar in g_bars:
        val = bar.get_height()
        ax2.text(bar.get_x() + bar.get_width() / 2, val + 2.0, f"{val:.1f}%", ha="center", va="bottom", fontsize=10, fontweight="bold", color="#14281D")

    fig.suptitle(
        "AI #5: Thực nghiệm Benchmark 50 câu — Hybrid RAG (Supabase pgvector + tsvector RRF) & Safety Guardrail",
        fontsize=13,
        fontweight="bold",
        color="#14281D",
        y=0.98,
    )
    plt.tight_layout(rect=[0, 0, 1, 0.94])
    CHART_PATH.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(CHART_PATH, dpi=300)
    plt.close(fig)
    print(f"Đã lưu biểu đồ RAG Benchmark 300 DPI tại: {CHART_PATH}")


if __name__ == "__main__":
    main()
