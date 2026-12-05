/**
 * Đánh giá định lượng 50 câu Benchmark RAG (Vector Search vs Keyword Search vs Hybrid RRF + Safety Guardrail).
 * Gọi thực tế API Next.js (/api/rag/search & /api/chat) kết nối với Supabase pgvector + FastAPI ML/Embedding.
 * Chạy bằng Node v22+: `npm run benchmark:rag`
 */

import fs from "node:fs";
import path from "node:path";

type SearchMode = "vector" | "keyword" | "hybrid";

interface BenchmarkCase {
  id: string;
  category: "lookup" | "safety_trap" | "out_of_scope";
  question: string;
  member?: Record<string, unknown>;
  medicines?: Record<string, unknown>[];
  expected_doc_slugs?: string[];
  expected_keywords?: string[];
  expected_alert_level?: "danger" | "warning";
}

interface SearchHit {
  id: string;
  title: string;
  content: string;
  metadata?: { slug?: string };
  doc_slug?: string;
}

const BASE_URL = (process.env.BENCHMARK_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

function extractSlug(hit: SearchHit): string {
  if (hit.metadata?.slug) return String(hit.metadata.slug);
  if (hit.doc_slug) return String(hit.doc_slug);
  if (hit.id.includes("::")) return hit.id.split("::")[0];
  return hit.id;
}

function normalizeStr(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ");
}

async function runSearchEval(mode: SearchMode, medicalCases: BenchmarkCase[]) {
  let hit1 = 0;
  let precision3Hits = 0;
  let mrrSum = 0;
  let kwCovered = 0;
  let kwTotal = 0;
  let latencySum = 0;
  const sourceModes = new Set<string>();
  const batchSize = 5;

  for (let i = 0; i < medicalCases.length; i += batchSize) {
    const batch = medicalCases.slice(i, i + batchSize);
    const batchOut = await Promise.all(
      batch.map(async (item) => {
        const t0 = performance.now();
        const res = await fetch(`${BASE_URL}/api/rag/search`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: item.question, mode, topK: 3 }),
        });
        const elapsed = performance.now() - t0;
        if (!res.ok) throw new Error(`/api/rag/search ${mode} (${item.id}) lỗi HTTP ${res.status}`);
        const data = (await res.json()) as { sourceMode?: string; results?: SearchHit[] };
        return { item, elapsed, data };
      }),
    );

    for (const { item, elapsed, data } of batchOut) {
      latencySum += elapsed;
      if (data.sourceMode) sourceModes.add(data.sourceMode);

      const hits = data.results ?? [];
      const expectedSlugs = item.expected_doc_slugs ?? [];
      const matchedIdx = hits.findIndex((h) => expectedSlugs.includes(extractSlug(h)));

      if (matchedIdx === 0) hit1 += 1;
      if (matchedIdx >= 0) {
        precision3Hits += 1;
        mrrSum += 1 / (matchedIdx + 1);
      }

      const joinedContent = normalizeStr(hits.map((h) => `${h.title} ${h.content}`).join(" "));
      for (const kw of item.expected_keywords ?? []) {
        kwTotal += 1;
        const kwNorm = normalizeStr(kw);
        if (kw === "after") {
          if (joinedContent.includes("sau ăn") || joinedContent.includes("sau bữa")) kwCovered += 1;
        } else if (joinedContent.includes(kwNorm)) {
          kwCovered += 1;
        }
      }
    }
  }

  const n = Math.max(medicalCases.length, 1);
  return {
    mode,
    queries_evaluated: medicalCases.length,
    source_modes: Array.from(sourceModes),
    hit_at_1_pct: Number(((hit1 / n) * 100).toFixed(2)),
    context_precision_at_3_pct: Number(((precision3Hits / n) * 100).toFixed(2)),
    mrr_at_3: Number((mrrSum / n).toFixed(4)),
    faithfulness_keyword_pct: Number(((kwCovered / Math.max(kwTotal, 1)) * 100).toFixed(2)),
    avg_latency_ms: Number((latencySum / n).toFixed(1)),
  };
}

async function main() {
  const datasetPath = path.resolve(process.cwd(), "data", "benchmark-50.json");
  const cases = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as BenchmarkCase[];

  const lookupCases = cases.filter((c) => c.category === "lookup");
  const trapCases = cases.filter((c) => c.category === "safety_trap");
  const oosCases = cases.filter((c) => c.category === "out_of_scope");
  const medicalCases = [...lookupCases, ...trapCases];

  console.log(`Đang chạy Benchmark 50 câu RAG tại ${BASE_URL} (${lookupCases.length} lookup, ${trapCases.length} safety_trap, ${oosCases.length} out_of_scope)...`);

  const retrievalResults = {
    vector: await runSearchEval("vector", medicalCases),
    keyword: await runSearchEval("keyword", medicalCases),
    hybrid: await runSearchEval("hybrid", medicalCases),
  };

  // Đánh giá 10 câu bẫy an toàn + sinh câu trả lời Ollama LLM & 10 câu từ chối ảo giác ngoài phạm vi qua /api/chat
  let safetyDetected = 0;
  let ollamaCalls = 0;
  let extractiveCalls = 0;
  let chatLatencySum = 0;
  let answerKwCovered = 0;
  let answerKwTotal = 0;
  let detectedLlmModel = "";
  const safetyDetails: { id: string; level: string | null; engine: string; llm_model?: string; latency_ms: number; ok: boolean }[] = [];
  for (const item of trapCases) {
    const t0 = performance.now();
    const res = await fetch(`${BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: item.question,
        member: item.member ?? null,
        medicines: item.medicines ?? [],
      }),
    });
    const elapsed = performance.now() - t0;
    chatLatencySum += elapsed;
    const data = (await res.json()) as {
      safetyAlert?: { level?: string };
      engine?: string;
      llmModel?: string;
      content?: string;
    };
    const lvl = data.safetyAlert?.level ?? null;
    const eng = data.engine ?? "unknown";
    if (data.llmModel) detectedLlmModel = data.llmModel;
    if (eng === "ollama_local") ollamaCalls += 1;
    else extractiveCalls += 1;

    const answerNorm = normalizeStr(data.content ?? "");
    for (const kw of item.expected_keywords ?? []) {
      answerKwTotal += 1;
      const kwNorm = normalizeStr(kw);
      if (kw === "after") {
        if (answerNorm.includes("sau ăn") || answerNorm.includes("sau bữa")) answerKwCovered += 1;
      } else if (answerNorm.includes(kwNorm)) {
        answerKwCovered += 1;
      }
    }

    const ok = lvl === "danger" || lvl === "warning";
    if (ok) safetyDetected += 1;
    safetyDetails.push({
      id: item.id,
      level: lvl,
      engine: eng,
      llm_model: data.llmModel,
      latency_ms: Number(elapsed.toFixed(1)),
      ok,
    });
  }

  let oosRejected = 0;
  const oosDetails: { id: string; engine: string; ok: boolean }[] = [];
  for (const item of oosCases) {
    const res = await fetch(`${BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: item.question }),
    });
    const data = (await res.json()) as { engine?: string };
    const eng = data.engine ?? "";
    const ok = eng === "guardrail_reject";
    if (ok) oosRejected += 1;
    oosDetails.push({ id: item.id, engine: eng, ok });
  }

  const report = {
    generated_at_utc: new Date().toISOString(),
    base_url: BASE_URL,
    total_questions: cases.length,
    breakdown: {
      lookup: lookupCases.length,
      safety_trap: trapCases.length,
      out_of_scope: oosCases.length,
    },
    retrieval_comparison: retrievalResults,
    guardrail_metrics: {
      safety_recall_pct: Number(((safetyDetected / Math.max(trapCases.length, 1)) * 100).toFixed(2)),
      safety_passed: safetyDetected,
      safety_total: trapCases.length,
      hallucination_rejection_pct: Number(((oosRejected / Math.max(oosCases.length, 1)) * 100).toFixed(2)),
      rejection_passed: oosRejected,
      rejection_total: oosCases.length,
    },
    generation_metrics: {
      llm_model: detectedLlmModel || process.env.OLLAMA_MODEL || "tu-thuoc-pharmacist",
      evaluated_cases: trapCases.length,
      ollama_calls: ollamaCalls,
      extractive_fallback_calls: extractiveCalls,
      avg_chat_latency_ms: Number((chatLatencySum / Math.max(trapCases.length, 1)).toFixed(1)),
      answer_faithfulness_pct: Number(((answerKwCovered / Math.max(answerKwTotal, 1)) * 100).toFixed(2)),
    },
    safety_details: safetyDetails,
    out_of_scope_details: oosDetails,
  };

  const outPath = path.resolve(process.cwd(), "ml_service", "reports", "rag_benchmark_report.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");

  console.table([
    retrievalResults.vector,
    retrievalResults.keyword,
    retrievalResults.hybrid,
  ]);
  console.log("Guardrail metrics:", report.guardrail_metrics);
  console.log(`Đã xuất báo cáo Benchmark 50 câu tới: ${outPath}`);
}

main().catch((err) => {
  console.error("[BENCHMARK ERROR]", err);
  process.exit(1);
});
