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

/** Màn hình Kho tri thức RAG & Bảng chỉ số 4 mô hình AI (/knowledge). */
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kho tri thức RAG &amp; Bảng chỉ số AI
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kiểm thử truy xuất Hybrid Search từ `drug_documents` và theo dõi Benchmark 4 mô hình Machine Learning.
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
              className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">{item.label}</p>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-base font-bold text-slate-900">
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
