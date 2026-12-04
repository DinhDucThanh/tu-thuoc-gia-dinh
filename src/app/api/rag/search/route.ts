import { NextResponse } from "next/server";
import { runHybridDrugSearch, type RagSearchMode } from "@/lib/rag/hybrid-retrieval";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    query?: string;
    topK?: number;
    mode?: RagSearchMode;
  };
  const query = (body.query ?? "").trim();
  if (!query) {
    return NextResponse.json({ error: "Vui lòng nhập từ khóa tra cứu thuốc." }, { status: 422 });
  }
  const mode: RagSearchMode =
    body.mode === "vector" || body.mode === "keyword" ? body.mode : "hybrid";
  const output = await runHybridDrugSearch(query, Math.min(10, Math.max(1, body.topK ?? 6)), mode);
  return NextResponse.json({
    query,
    mode,
    sourceMode: output.sourceMode,
    results: output.results,
  });
}
