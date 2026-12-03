import type * as React from "react";
import { Cpu, Database, FileText, Layers } from "lucide-react";
import {
  ML_MODEL_BENCHMARKS,
  SAMPLE_DRUG_DOCUMENTS,
} from "@/lib/mock-data/knowledge-data";
import { HybridSearchLab } from "./HybridSearchLab";
import { MlBenchmarkGrid } from "./MlBenchmarkGrid";

interface ThesisShowcaseViewProps {
  dbStatusSlot?: React.ReactNode;
}

/** Màn hình Góc Chuyên Gia & Báo Cáo AI (/knowledge) dành cho đánh giá kỹ thuật. */
export function ThesisShowcaseView({ dbStatusSlot }: ThesisShowcaseViewProps) {
  const totalChunks = SAMPLE_DRUG_DOCUMENTS.reduce(
    (sum, doc) => sum + doc.chunksCount,
    0,
  );

  const stats = [
    {
      label: "Tài liệu dược lý (drug_documents)",
      value: `${SAMPLE_DRUG_DOCUMENTS.length} tài liệu`,
      icon: FileText,
    },
    {
      label: "Đoạn vector 768 chiều",
      value: `${totalChunks} chunks`,
      icon: Layers,
    },
    {
      label: "Chỉ mục tìm kiếm kết hợp",
      value: "pgvector + tsvector",
      icon: Database,
    },
    {
      label: "Embedding & LLM",
      value: "text-embedding-004 / 2.5 Flash",
      icon: Cpu,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-[24px] font-semibold tracking-tight text-[#14281D] sm:text-[26px]">
            Góc Chuyên Gia &amp; Báo Cáo AI
          </h1>
          <p className="mt-0.5 text-[14px] text-[#425449] sm:text-[15px]">
            Kiểm thử kỹ thuật tìm kiếm Hybrid Search (
            <code className="font-mono text-[13px]">pgvector</code> +{" "}
            <code className="font-mono text-[13px]">tsvector</code> + RRF) và
            hiệu năng 4 mô hình Machine Learning.
          </p>
        </div>
        {dbStatusSlot ? <div className="shrink-0">{dbStatusSlot}</div> : null}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="surface-apothecary rounded-[18px] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#425449]">
                  {item.label}
                </p>
                <Icon className="h-4 w-4 shrink-0 text-[#C85A32]" />
              </div>
              <p className="mt-1.5 font-mono text-[14px] font-bold text-[#14281D]">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <HybridSearchLab />
      <MlBenchmarkGrid benchmarks={ML_MODEL_BENCHMARKS} />
    </div>
  );
}
