import { NextResponse } from "next/server";
import { getMlApiBaseUrl } from "@/lib/ml/server-proxy";

/** Quét ảnh vỏ hộp/toa thuốc bằng RapidOCR cục bộ trên FastAPI (không dùng API key bên ngoài). */
export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Vui lòng chọn tệp ảnh thuốc hợp lệ." }, { status: 422 });
    }

    const forwardForm = new FormData();
    forwardForm.append("file", file, file.name);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(`${getMlApiBaseUrl()}/api/ml/scan-medicine`, {
        method: "POST",
        body: forwardForm,
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return NextResponse.json(
          { error: (data as { detail?: string }).detail ?? "Không đọc được ảnh thuốc bằng OCR." },
          { status: res.status },
        );
      }
      return NextResponse.json(data);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Quá trình nhận diện ảnh OCR quá thời gian chờ."
        : "Chưa kết nối được máy chủ OCR cục bộ (FastAPI cổng 8000).";
    return NextResponse.json({ error: msg, mlOffline: true }, { status: 503 });
  }
}
