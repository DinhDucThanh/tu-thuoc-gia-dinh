import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const filePath = path.resolve(
      process.cwd(),
      "ml_service",
      "reports",
      "llm_finetune_report.json",
    );
    const raw = await fs.readFile(filePath, "utf8");
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json(
      { error: "Chưa có báo cáo QLoRA Fine-Tuning. Hãy chạy train_llm_qlora.py." },
      { status: 404 },
    );
  }
}
