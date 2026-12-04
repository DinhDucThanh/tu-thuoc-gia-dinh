import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getMlApiBaseUrl } from "@/lib/ml/server-proxy";

export async function GET() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${getMlApiBaseUrl()}/api/ml/metrics`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json({ ...data, source: "fastapi_live" });
    }
  } catch {
    // Fallback sang đọc trực tiếp metrics_summary.json trên ổ đĩa
  } finally {
    clearTimeout(timer);
  }

  try {
    const filePath = path.resolve(process.cwd(), "ml_service", "models", "metrics_summary.json");
    const raw = await fs.readFile(filePath, "utf8");
    return NextResponse.json({ ...JSON.parse(raw), source: "disk_snapshot" });
  } catch {
    return NextResponse.json({ error: "Chưa tìm thấy metrics_summary.json." }, { status: 404 });
  }
}
