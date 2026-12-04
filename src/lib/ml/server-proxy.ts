import { NextResponse } from "next/server";

export function getMlApiBaseUrl(): string {
  return (process.env.ML_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
}

export async function forwardJsonToMl(
  path: string,
  method: "GET" | "POST",
  body?: unknown,
  timeoutMs = 10000,
) {
  const url = `${getMlApiBaseUrl()}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { error: (data as { detail?: string }).detail ?? "Lỗi từ máy chủ ML.", mlOffline: false },
        { status: res.status },
      );
    }
    return NextResponse.json(data);
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Máy chủ ML phản hồi quá thời gian chờ."
        : "Chưa kết nối được máy chủ ML (FastAPI cổng 8000).";
    return NextResponse.json({ error: msg, mlOffline: true }, { status: 503 });
  } finally {
    clearTimeout(timer);
  }
}
