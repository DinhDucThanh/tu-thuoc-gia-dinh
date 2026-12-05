"use client";

import * as React from "react";
import Image from "next/image";
import { ChevronDown, ChevronUp, Cpu, FileImage } from "lucide-react";

interface LlmEvalMetrics {
  test_samples: number;
  test_loss: number;
  perplexity: number;
  gen_samples: number;
  token_f1_pct: number;
  rouge_l_pct: number;
  vietnamese_purity_pct: number;
}

interface LlmFinetuneReport {
  base_model: string;
  ollama_model: string;
  method: string;
  hardware: {
    gpu: string;
    peak_vram_mb: number;
  };
  lora_config: {
    r: number;
    lora_alpha: number;
    trainable_params: number;
    total_params: number;
    trainable_pct: number;
  };
  dataset: {
    counts: { train: number; val: number; test: number; total?: number };
    sources: string[];
  };
  training: {
    max_steps: number;
    duration_sec: number;
  };
  before_finetune: LlmEvalMetrics;
  after_finetune: LlmEvalMetrics;
}

/** Hiển thị kết quả QLoRA Fine-Tuning Dược sĩ AI & biểu đồ 300 DPI trên /knowledge. */
export function LlmFinetuneCard() {
  const [report, setReport] = React.useState<LlmFinetuneReport | null>(null);
  const [showChart, setShowChart] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch("/api/rag/llm-report")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LlmFinetuneReport | null) => {
        if (active && data?.after_finetune) setReport(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!report) return null;

  const before = report.before_finetune;
  const after = report.after_finetune;
  const metrics = [
    {
      label: "Test Cross-Entropy Loss (thấp hơn = tốt hơn)",
      before: before.test_loss.toFixed(4),
      after: after.test_loss.toFixed(4),
    },
    {
      label: "Perplexity trên ViMedAQA Test (thấp hơn = tốt hơn)",
      before: before.perplexity.toFixed(2),
      after: after.perplexity.toFixed(2),
    },
    {
      label: "Token-F1 tiếng Việt (%)",
      before: `${before.token_f1_pct}%`,
      after: `${after.token_f1_pct}%`,
    },
    {
      label: "ROUGE-L (%)",
      before: `${before.rouge_l_pct}%`,
      after: `${after.rouge_l_pct}%`,
    },
    {
      label: "Thuần tiếng Việt (0 lẫn ký tự ngoại lai)",
      before: `${before.vietnamese_purity_pct}%`,
      after: `${after.vietnamese_purity_pct}%`,
    },
  ];

  return (
    <section className="surface-apothecary space-y-4 rounded-[20px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 font-serif text-[19px] font-semibold text-[#14281D]">
          <Cpu className="h-5 w-5 text-[#C85A32]" />
          <span>Fine-Tuning LLM Dược sĩ bằng QLoRA ({report.ollama_model})</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] font-bold">
          <span className="rounded-full bg-[#EFECE4] px-3 py-1 text-[#14281D]">
            Base: {report.base_model}
          </span>
          <span className="rounded-full bg-[#EAF4EE] px-3 py-1 text-[#1B4332]">
            LoRA r={report.lora_config.r} · {report.lora_config.trainable_pct}% tham số học
          </span>
          <span className="rounded-full bg-[#FBF0EA] px-3 py-1 text-[#9A3D1C]">
            {report.hardware.gpu} ({report.hardware.peak_vram_mb} MB VRAM)
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#425449]">
        <span className="font-semibold text-[#14281D]">Dataset ({report.dataset.counts.train} train / {report.dataset.counts.val} val / {report.dataset.counts.test} test):</span>
        <span className="rounded-md bg-[#EFECE4] px-2 py-0.5 font-mono">ViMedAQA (drug + medicine)</span>
        <span className="rounded-md bg-[#EFECE4] px-2 py-0.5 font-mono">Vinmec &amp; eDoctor QA</span>
        <span className="rounded-md bg-[#EFECE4] px-2 py-0.5 font-mono">134 Dược thư VN + An toàn thuốc</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E3DDD2] bg-[#FFFDF9]">
        <table className="w-full min-w-[540px] text-left text-[13px]">
          <thead className="bg-[#EFECE4]/70 font-mono text-[12px] text-[#425449]">
            <tr>
              <th className="px-4 py-2.5">Chỉ số đánh giá (Tập Test độc lập)</th>
              <th className="px-4 py-2.5 text-right">Trước QLoRA (Base)</th>
              <th className="px-4 py-2.5 text-right text-[#1B4332]">Sau QLoRA ({report.ollama_model})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3DDD2]">
            {metrics.map((row) => (
              <tr key={row.label} className="text-[#425449]">
                <td className="px-4 py-2.5 font-medium text-[#14281D]">{row.label}</td>
                <td className="px-4 py-2.5 text-right font-mono">{row.before}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-[#1B4332]">{row.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2.5 border-t border-[#E3DDD2] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] text-[#425449]">
          <span className="flex items-center gap-1.5">
            <FileImage className="h-4 w-4 text-[#C85A32]" />
            ml_service/charts/ml6_llm_qlora.png · {report.training.max_steps} steps ({Math.round(report.training.duration_sec / 60)} phút)
          </span>
          <button
            type="button"
            onClick={() => setShowChart((p) => !p)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE4] px-3 py-1 font-sans text-[12px] font-bold text-[#1B4332] hover:bg-[#E3DDD2]"
          >
            {showChart ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showChart ? "Ẩn biểu đồ" : "Xem biểu đồ Loss & Before/After 300 DPI"}
          </button>
        </div>
        {showChart ? (
          <Image
            src="/api/ml/charts/ml6_llm_qlora.png"
            alt="Biểu đồ QLoRA Fine-Tuning Trước và Sau huấn luyện"
            width={1320}
            height={540}
            unoptimized
            className="h-auto w-full rounded-xl border border-[#E3DDD2] bg-white"
          />
        ) : null}
      </div>
    </section>
  );
}
