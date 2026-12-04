"use client";

import * as React from "react";
import Image from "next/image";
import { ChevronDown, ChevronUp, FileImage, ShieldCheck } from "lucide-react";

interface RetrievalModeStats {
  mode: string;
  hit_at_1_pct: number;
  context_precision_at_3_pct: number;
  mrr_at_3: number;
  faithfulness_keyword_pct: number;
  avg_latency_ms: number;
  source_modes?: string[];
}

interface RagBenchmarkReport {
  total_questions: number;
  retrieval_comparison: Record<"vector" | "keyword" | "hybrid", RetrievalModeStats>;
  guardrail_metrics: {
    safety_recall_pct: number;
    safety_passed: number;
    safety_total: number;
    hallucination_rejection_pct: number;
    rejection_passed: number;
    rejection_total: number;
  };
  generation_metrics?: {
    llm_model: string;
    ollama_calls: number;
    extractive_fallback_calls: number;
    avg_chat_latency_ms: number;
    answer_faithfulness_pct: number;
  };
}

const MODE_LABELS: Record<"vector" | "keyword" | "hybrid", string> = {
  vector: "Vector thuần (pgvector)",
  keyword: "Từ khóa (tsvector)",
  hybrid: "Hybrid RAG (RRF)",
};

/** Hiển thị kết quả Benchmark 50 câu RAG & biểu đồ 300 DPI thứ 5 trên /knowledge. */
export function RagBenchmarkCard() {
  const [report, setReport] = React.useState<RagBenchmarkReport | null>(null);
  const [showChart, setShowChart] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch("/api/rag/benchmark")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: RagBenchmarkReport | null) => {
        if (active && data?.retrieval_comparison) setReport(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!report) return null;

  const modes: ("vector" | "keyword" | "hybrid")[] = ["vector", "keyword", "hybrid"];
  const guard = report.guardrail_metrics;
  const gen = report.generation_metrics;

  return (
    <section className="surface-apothecary space-y-4 rounded-[20px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 font-serif text-[19px] font-semibold text-[#14281D]">
          <ShieldCheck className="h-5 w-5 text-[#1B4332]" />
          <span>Thực nghiệm Benchmark {report.total_questions} câu — Hybrid RAG &amp; Safety Guardrail</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#EAF4EE] px-3 py-1 font-mono text-[12px] font-bold text-[#1B4332]">
            Safety Recall: {guard.safety_recall_pct}% ({guard.safety_passed}/{guard.safety_total})
          </span>
          <span className="rounded-full bg-[#EFECE4] px-3 py-1 font-mono text-[12px] font-bold text-[#14281D]">
            Từ chối ngoài phạm vi: {guard.hallucination_rejection_pct}% ({guard.rejection_passed}/{guard.rejection_total})
          </span>
          {gen ? (
            <span className="rounded-full bg-[#FBF0EA] px-3 py-1 font-mono text-[12px] font-bold text-[#9A3D1C]">
              Ollama {gen.llm_model} · Faithfulness trả lời: {gen.answer_faithfulness_pct}% ({gen.ollama_calls}/{gen.ollama_calls + gen.extractive_fallback_calls})
            </span>
          ) : null}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E3DDD2] bg-[#FFFDF9]">
        <table className="w-full min-w-[600px] text-left text-[13px]">
          <thead className="bg-[#EFECE4]/70 font-mono text-[12px] text-[#425449]">
            <tr>
              <th className="px-4 py-2.5">Chế độ truy xuất</th>
              <th className="px-3 py-2.5 text-right">Hit@1 (%)</th>
              <th className="px-3 py-2.5 text-right">Context Precision@3</th>
              <th className="px-3 py-2.5 text-right">MRR@3</th>
              <th className="px-3 py-2.5 text-right">Faithfulness (%)</th>
              <th className="px-4 py-2.5 text-right">Độ trễ TB</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3DDD2]">
            {modes.map((m) => {
              const row = report.retrieval_comparison[m];
              const isHybrid = m === "hybrid";
              return (
                <tr key={m} className={isHybrid ? "bg-[#EAF4EE]/45 font-semibold text-[#14281D]" : "text-[#425449]"}>
                  <td className="px-4 py-2.5">{MODE_LABELS[m]}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.hit_at_1_pct}%</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.context_precision_at_3_pct}%</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.mrr_at_3}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.faithfulness_keyword_pct}%</td>
                  <td className="px-4 py-2.5 text-right font-mono">{row.avg_latency_ms} ms</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-2.5 border-t border-[#E3DDD2] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] text-[#425449]">
          <span className="flex items-center gap-1.5">
            <FileImage className="h-4 w-4 text-[#C85A32]" />
            ml_service/charts/ml5_rag_benchmark.png
          </span>
          <button
            type="button"
            onClick={() => setShowChart((p) => !p)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE4] px-3 py-1 font-sans text-[12px] font-bold text-[#1B4332] hover:bg-[#E3DDD2]"
          >
            {showChart ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showChart ? "Ẩn biểu đồ" : "Xem biểu đồ 300 DPI"}
          </button>
        </div>
        {showChart ? (
          <Image
            src="/api/ml/charts/ml5_rag_benchmark.png"
            alt="Biểu đồ Benchmark 50 câu Vector vs Hybrid RAG"
            width={1350}
            height={540}
            unoptimized
            className="h-auto w-full rounded-xl border border-[#E3DDD2] bg-white"
          />
        ) : null}
      </div>
    </section>
  );
}
