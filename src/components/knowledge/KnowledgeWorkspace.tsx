import type * as React from "react";
import { Cpu, Database, FileText, Layers } from "lucide-react";
import {
  ML_MODEL_BENCHMARKS,
  SAMPLE_DRUG_DOCUMENTS,
} from "@/lib/mock-data/knowledge-data";
import { HybridSearchPanel } from "./HybridSearchPanel";
import { MlBenchmarkGrid } from "./MlBenchmarkGrid";

interface KnowledgeWorkspaceProps {
  dbStatusSlot?: React.ReactNode;
}

/** Màn hình Góc Chuyên Gia & Báo Cáo AI (/knowledge) phục vụ kiểm thử & bảo vệ đồ án. */
export function KnowledgeWorkspace({ dbStatusSlot }: KnowledgeWorkspaceProps) {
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
      label: "Đoạn văn bản vector 768 chiều",
      value: `${totalChunks} chunks`,
      icon: Layers,
    },
    {
      label: "Chỉ mục tìm kiếm kết hợp",
      value: "pgvector + tsvector",
      icon: Database,
    },
    {
      label: "Mô hình Embedding & LLM",
      value: "text-embedding-004 · 2.5 Flash",
      icon: Cpu,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight text-[#0F172A] sm:text-[30px]">
            Góc Chuyên Gia &amp; Báo Cáo AI
          </h1>
          <p className="mt-1 text-base text-slate-700 sm:text-lg">
            Khu vực dành cho kiểm thử kỹ thuật: tìm kiếm Hybrid Search (`pgvector` + `tsvector` + RRF) và hiệu năng 4 mô hình ML.
          </p>
        </div>
        {dbStatusSlot ? <div className="shrink-0">{dbStatusSlot}</div> : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-600">{item.label}</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-lg font-extrabold text-[#0F172A]">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      <HybridSearchPanel />
      <MlBenchmarkGrid benchmarks={ML_MODEL_BENCHMARKS} />
    </div>
  );
}
