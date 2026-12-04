import fs from "node:fs/promises";
import path from "node:path";
import { getMlApiBaseUrl } from "@/lib/ml/server-proxy";
import { createClient } from "@/lib/supabase/server";

export type RagSearchMode = "hybrid" | "vector" | "keyword";

export interface HybridRagHit {
  id: string;
  title: string;
  content: string;
  source: string;
  vector_score: number;
  keyword_score: number;
  rrf_score: number;
  metadata?: Record<string, unknown>;
}

export interface HybridSearchOutput {
  sourceMode: "supabase_hybrid" | "local_ml_hybrid" | "disk_keyword_fallback";
  results: HybridRagHit[];
}

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function stripLeadingMarkdownHeader(raw: string): string {
  return raw.replace(/^#+\s*/gm, "").trim();
}

async function diskKeywordFallback(query: string, topK: number): Promise<HybridRagHit[]> {
  try {
    const dir = path.resolve(process.cwd(), "data", "drugs");
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".md"));
    const tokens = normalizeText(query).split(/\s+/).filter((t) => t.length >= 2);
    const hits: HybridRagHit[] = [];

    for (const f of files) {
      const raw = await fs.readFile(path.join(dir, f), "utf8");
      const firstLine = raw.split(/\r?\n/)[0]?.replace(/^#\s*/, "").trim() || f;
      const bodyStart = raw.indexOf("\n## ");
      const clinicalBody = bodyStart >= 0 ? raw.slice(bodyStart + 1) : raw;
      const norm = normalizeText(raw);
      const score = tokens.reduce((acc, tk) => acc + (norm.includes(tk) ? 1 : 0), 0) / Math.max(tokens.length, 1);
      if (score > 0 || hits.length < topK) {
        hits.push({
          id: f,
          title: firstLine,
          content: stripLeadingMarkdownHeader(clinicalBody).slice(0, 700),
          source: "Dược thư Quốc gia Việt Nam (Tài liệu cục bộ)",
          vector_score: 0,
          keyword_score: Number(score.toFixed(4)),
          rrf_score: Number((score / 60).toFixed(5)),
        });
      }
    }
    return hits.sort((a, b) => b.keyword_score - a.keyword_score).slice(0, topK);
  } catch {
    return [];
  }
}

export async function runHybridDrugSearch(
  query: string,
  topK = 5,
  mode: RagSearchMode = "hybrid",
): Promise<HybridSearchOutput> {
  const mlBase = getMlApiBaseUrl();

  // 1. Tạo vector 768d cục bộ rồi thử RPC match_drug_hybrid trên Supabase
  try {
    const embController = new AbortController();
    const embTimer = setTimeout(() => embController.abort(), 8000);
    const embRes = await fetch(`${mlBase}/api/rag/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts: [query], is_query: true }),
      signal: embController.signal,
    }).finally(() => clearTimeout(embTimer));

    if (embRes.ok) {
      const embJson = (await embRes.json()) as { embeddings?: number[][] };
      const qVec = embJson.embeddings?.[0];
      if (qVec && qVec.length === 768) {
        const supabase = await createClient();
        const { data, error } = await supabase.rpc("match_drug_hybrid", {
          query_text: query,
          query_embedding: qVec,
          match_count: topK,
          rrf_k: 60,
          search_mode: mode,
        });
        if (!error && Array.isArray(data) && data.length > 0) {
          return {
            sourceMode: "supabase_hybrid",
            results: data.map((row) => ({
              id: String(row.id),
              title: String(row.title),
              content: stripLeadingMarkdownHeader(String(row.content)),
              source: String(row.source ?? "Dược thư Quốc gia Việt Nam"),
              vector_score: Number(row.vector_score ?? 0),
              keyword_score: Number(row.keyword_score ?? 0),
              rrf_score: Number(row.rrf_score ?? 0),
              metadata: (row.metadata as Record<string, unknown>) ?? {},
            })),
          };
        }
      }
    }
  } catch {
    // Fallback xuống tìm kiếm Hybrid cục bộ trên ml_service
  }

  // 2. Fallback: Tìm kiếm Hybrid 768d + Keyword + RRF trực tiếp trên data/drugs/*.md qua FastAPI
  try {
    const localController = new AbortController();
    const localTimer = setTimeout(() => localController.abort(), 25000);
    const localRes = await fetch(`${mlBase}/api/rag/search-local`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, top_k: topK, mode, rrf_k: 60 }),
      signal: localController.signal,
    }).finally(() => clearTimeout(localTimer));

    if (localRes.ok) {
      const localJson = (await localRes.json()) as { results?: HybridRagHit[] };
      if (localJson.results && localJson.results.length > 0) {
        const filtered = localJson.results
          .filter((r) => !String(r.id).endsWith("::chunk-0"))
          .map((r) => ({ ...r, content: stripLeadingMarkdownHeader(r.content) }));
        return { sourceMode: "local_ml_hybrid", results: filtered.length > 0 ? filtered : localJson.results };
      }
    }
  } catch {
    // Fallback cuối nếu FastAPI chưa bật
  }

  return {
    sourceMode: "disk_keyword_fallback",
    results: await diskKeywordFallback(query, topK),
  };
}
