import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const filePath = path.resolve(
      process.cwd(),
      "ml_service",
      "reports",
      "rag_benchmark_report.json",
    );
    const raw = await fs.readFile(filePath, "utf8");
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json(
      { error: "Chưa có dữ liệu Benchmark 50 câu RAG. Hãy chạy npm run benchmark:rag." },
      { status: 404 },
    );
  }
}
