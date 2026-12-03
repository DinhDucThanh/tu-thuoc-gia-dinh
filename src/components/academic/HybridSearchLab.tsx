"use client";

import * as React from "react";
import { BookText, Search, Sparkles } from "lucide-react";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { SAMPLE_DRUG_DOCUMENTS } from "@/lib/mock-data/knowledge-data";
import { cn } from "@/lib/utils";
import {
  scoreDocument,
  TEST_QUERIES,
  type SearchMode,
} from "./hybrid-scoring";

/** Phòng kiểm thử tìm kiếm Hybrid Search (pgvector + tsvector + RRF) cho hội đồng. */
export function HybridSearchLab() {
  const [query, setQuery] = React.useState("dị ứng penicillin augmentin");
  const [mode, setMode] = React.useState<SearchMode>("hybrid");

  const rankedDocs = SAMPLE_DRUG_DOCUMENTS.map((doc) =>
    scoreDocument(doc, query, mode),
  ).sort((a, b) => b.combinedScore - a.combinedScore);

  return (
    <section className="surface-apothecary space-y-4 rounded-[22px] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-serif text-[19px] font-semibold text-[#14281D]">
            <Sparkles className="h-4 w-4 text-[#C85A32]" />
            <span>Kiểm thử Hybrid Search (pgvector + tsvector)</span>
          </div>
          <p className="mt-0.5 text-[14px] text-[#425449]">
            Kết hợp tìm kiếm ngữ nghĩa Vector 768 chiều (
            <code className="font-mono text-[12px]">text-embedding-004</code>) và
            chỉ mục từ khóa <code className="font-mono text-[12px]">tsvector</code>{" "}
            theo điểm RRF.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "hybrid", label: "Hybrid RRF" },
              { id: "vector", label: "Chỉ pgvector" },
              { id: "keyword", label: "Chỉ tsvector" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={cn(
                "min-h-[38px] rounded-xl px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
                mode === item.id
                  ? "bg-[#14281D] text-[#FFFDF9]"
                  : "bg-[#EFECE4] text-[#14281D] hover:bg-[#E3DDD2]",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#425449]" />
          <ApothecaryInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập từ khóa hoặc câu truy vấn dược lý..."
            className="pl-10"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setQuery("")}
          className="h-[42px] min-h-[42px] rounded-xl px-4 text-[13px] font-semibold"
        >
          Xóa từ khóa
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="font-semibold text-[#425449]">Truy vấn mẫu:</span>
        {TEST_QUERIES.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setQuery(q)}
            className="min-h-[34px] rounded-xl bg-[#F7F5F0] px-3 py-1 font-semibold text-[#1B4332] transition-colors hover:bg-[#EFECE4]"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="space-y-3 pt-1">
        {rankedDocs.slice(0, 5).map((doc, idx) => (
          <article key={doc.id} className="rounded-[16px] bg-[#F7F5F0] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#1B4332] font-mono text-[13px] font-bold text-[#FFFDF9]">
                  {idx + 1}
                </span>
                <div>
                  <h3 className="font-serif text-[16px] font-semibold text-[#14281D]">
                    {doc.title}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[#425449]">
                    <BookText className="mr-1.5 inline h-3.5 w-3.5 text-[#C85A32]" />
                    {doc.source} ({doc.chunksCount} đoạn vector, {doc.category})
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 font-mono text-[12px] font-semibold">
                <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[#425449]">
                  Vector: {doc.vectorScore}
                </span>
                <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[#425449]">
                  Keyword: {doc.keywordScore}
                </span>
                <span className="rounded-full bg-[#E6EFE9] px-2.5 py-0.5 text-[#1B4332]">
                  RRF: {doc.combinedScore}
                </span>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-2.5">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E3DDD2]">
                <div
                  className="h-full rounded-full bg-[#1B4332] transition-all"
                  style={{ width: `${Math.round(doc.combinedScore * 100)}%` }}
                />
              </div>
              <span className="font-mono text-[12px] font-bold text-[#14281D]">
                {Math.round(doc.combinedScore * 100)}%
              </span>
            </div>

            <p className="mt-2 text-[14px] leading-relaxed text-[#425449]">
              {doc.summary}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
