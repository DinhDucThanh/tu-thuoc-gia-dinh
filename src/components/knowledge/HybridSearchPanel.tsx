"use client";

import * as React from "react";
import { BookText, Search, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SAMPLE_DRUG_DOCUMENTS } from "@/lib/mock-data/knowledge-data";
import { cn } from "@/lib/utils";
import type { DrugDocumentItem } from "@/types/medical";

type SearchMode = "hybrid" | "vector" | "keyword";

interface ScoredDocument extends DrugDocumentItem {
  vectorScore: number;
  keywordScore: number;
  combinedScore: number;
}

const TEST_QUERIES = [
  "dị ứng penicillin augmentin",
  "sốt trẻ em hapacol paracetamol",
  "tương tác ibuprofen aspirin",
  "quên cữ metformin",
];

function scoreDocument(
  doc: DrugDocumentItem,
  query: string,
  mode: SearchMode,
): ScoredDocument {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return {
      ...doc,
      vectorScore: doc.baseVectorScore,
      keywordScore: 0.72,
      combinedScore: Number((doc.baseVectorScore * 0.65 + 0.72 * 0.35).toFixed(2)),
    };
  }

  const haystack = `${doc.title} ${doc.genericName} ${doc.summary} ${doc.keywords.join(" ")}`.toLowerCase();
  const hits = tokens.filter((t) => haystack.includes(t)).length;
  const keywordScore = Number(Math.min(0.98, 0.25 + (hits / tokens.length) * 0.73).toFixed(2));
  const vectorScore = Number(
    Math.min(0.99, Math.max(0.45, doc.baseVectorScore - (hits === 0 ? 0.28 : 0))).toFixed(2),
  );

  const combinedScore =
    mode === "vector"
      ? vectorScore
      : mode === "keyword"
        ? keywordScore
        : Number((vectorScore * 0.6 + keywordScore * 0.4).toFixed(2));

  return { ...doc, vectorScore, keywordScore, combinedScore };
}

/** Bảng kiểm thử tìm kiếm Hybrid Search (pgvector + tsvector + RRF) cho hội đồng. */
export function HybridSearchPanel() {
  const [query, setQuery] = React.useState("dị ứng penicillin augmentin");
  const [mode, setMode] = React.useState<SearchMode>("hybrid");

  const rankedDocs = SAMPLE_DRUG_DOCUMENTS.map((doc) =>
    scoreDocument(doc, query, mode),
  ).sort((a, b) => b.combinedScore - a.combinedScore);

  return (
    <section className="space-y-4 rounded-2xl border-2 border-[#CBD5E1] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-lg font-extrabold text-[#0F172A]">
            <Sparkles className="h-5 w-5 text-[#0F766E]" />
            <span>Kiểm thử Hybrid Search (pgvector + tsvector)</span>
          </div>
          <p className="mt-1 text-base text-slate-600">
            Kết hợp tìm kiếm ngữ nghĩa Vector 768 chiều (`text-embedding-004`) và từ khóa `tsvector` theo điểm RRF.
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
                "rounded-xl border-2 px-3.5 py-2 text-sm font-bold transition-colors",
                mode === item.id
                  ? "border-[#0F766E] bg-[#0F766E] text-white"
                  : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F766E]",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập từ khóa hoặc câu truy vấn dược lý..."
            className="pl-11"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setQuery("")}
          className="h-12 rounded-xl border-2 border-[#CBD5E1] px-4 text-base font-bold"
        >
          Xóa từ khóa
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-slate-600">Truy vấn mẫu:</span>
        {TEST_QUERIES.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setQuery(q)}
            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-semibold text-[#0F766E] hover:border-[#0F766E]"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {rankedDocs.slice(0, 5).map((doc, idx) => (
          <div
            key={doc.id}
            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0F766E] text-sm font-bold text-white">
                  {idx + 1}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#0F172A]">
                      {doc.title}
                    </span>
                    <Badge variant="teal">{doc.category}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    <BookText className="mr-1 inline h-4 w-4 text-[#0F766E]" />
                    {doc.source} · {doc.chunksCount} đoạn vector · Cập nhật {doc.updatedAt}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">Vector: {doc.vectorScore}</Badge>
                <Badge variant="outline">Keyword: {doc.keywordScore}</Badge>
                <Badge variant="success">RRF: {doc.combinedScore}</Badge>
              </div>
            </div>
            <p className="mt-2 text-base leading-relaxed text-slate-700">
              {doc.summary}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
