"use client";

import * as React from "react";
import { BookText, Loader2, Search, Sparkles } from "lucide-react";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TEST_QUERIES, type SearchMode } from "./hybrid-scoring";

interface SearchHit {
  id: string;
  title: string;
  content: string;
  source: string;
  vector_score: number;
  keyword_score: number;
  rrf_score: number;
}

/** Phòng kiểm thử Hybrid Search thật (pgvector 768d + tsvector + RRF). */
export function HybridSearchLab() {
  const [query, setQuery] = React.useState("dị ứng penicillin augmentin");
  const [mode, setMode] = React.useState<SearchMode>("hybrid");
  const [loading, setLoading] = React.useState(false);
  const [sourceMode, setSourceMode] = React.useState("local_ml_hybrid");
  const [hits, setHits] = React.useState<SearchHit[]>([]);

  React.useEffect(() => {
    const q = query.trim();
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (!q) {
        if (active) setHits([]);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch("/api/rag/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q, mode, topK: 5 }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { sourceMode?: string; results?: SearchHit[] };
        if (!active) return;
        setSourceMode(data.sourceMode ?? "local_ml_hybrid");
        setHits(data.results ?? []);
      } catch {
        // Bỏ qua khi abort hoặc offline
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, mode]);

  const maxScore = Math.max(...hits.map((h) => h.rrf_score), 0.001);

  return (
    <section className="surface-apothecary space-y-4 rounded-[22px] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-serif text-[19px] font-semibold text-[#14281D]">
            <Sparkles className="h-4 w-4 text-[#C85A32]" />
            <span>Kiểm thử Hybrid Search (pgvector 768d + tsvector + RRF)</span>
          </div>
          <p className="mt-0.5 text-[14px] text-[#425449]">
            Vector đa ngôn ngữ cục bộ (<code className="font-mono text-[12px]">MiniLM-768d</code>) kết hợp từ khóa{" "}
            <code className="font-mono text-[12px]">tsvector</code> · Nguồn đang chạy:{" "}
            <strong className="text-[#1B4332]">
              {sourceMode === "supabase_hybrid"
                ? "Supabase pgvector RPC"
                : sourceMode === "local_ml_hybrid"
                  ? "Local Hybrid 768d (FastAPI)"
                  : "Từ khóa cục bộ (Disk)"}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "hybrid", label: "Hybrid RRF" },
              { id: "vector", label: "Chỉ Vector 768d" },
              { id: "keyword", label: "Chỉ Từ khóa" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={cn(
                "min-h-[38px] rounded-xl px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
                mode === item.id ? "bg-[#14281D] text-[#FFFDF9]" : "bg-[#EFECE4] text-[#14281D] hover:bg-[#E3DDD2]",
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
        <Button type="button" variant="outline" onClick={() => setQuery("")} className="h-[42px] min-h-[42px] rounded-xl px-4 text-[13px] font-semibold">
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

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-[14px] text-[#425449]">
          <Loader2 className="h-4 w-4 animate-spin text-[#1B4332]" />
          <span>Đang truy xuất Hybrid Search 768 chiều...</span>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {hits.map((doc, idx) => {
            const pct = Math.min(100, Math.max(8, Math.round((doc.rrf_score / maxScore) * 100)));
            return (
              <article key={doc.id} className="rounded-[16px] bg-[#F7F5F0] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#1B4332] font-mono text-[13px] font-bold text-[#FFFDF9]">
                      {idx + 1}
                    </span>
                    <div>
                      <h3 className="font-serif text-[16px] font-semibold text-[#14281D]">{doc.title}</h3>
                      <p className="mt-0.5 text-[13px] text-[#425449]">
                        <BookText className="mr-1.5 inline h-3.5 w-3.5 text-[#C85A32]" />
                        {doc.source}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[12px] font-semibold">
                    <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[#425449]">Vector: {doc.vector_score.toFixed(3)}</span>
                    <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[#425449]">Keyword: {doc.keyword_score.toFixed(3)}</span>
                    <span className="rounded-full bg-[#E6EFE9] px-2.5 py-0.5 text-[#1B4332]">Score: {doc.rrf_score.toFixed(4)}</span>
                  </div>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#E3DDD2]">
                  <div className="h-full rounded-full bg-[#1B4332] transition-all" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-[14px] leading-relaxed text-[#425449]">{doc.content}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
