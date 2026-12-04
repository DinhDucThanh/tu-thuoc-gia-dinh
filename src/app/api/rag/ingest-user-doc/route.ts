import { NextResponse } from "next/server";
import { getMlApiBaseUrl } from "@/lib/ml/server-proxy";
import { createClient } from "@/lib/supabase/server";

interface IngestUserDocPayload {
  title?: string;
  content?: string;
  source?: string;
  medicineId?: string | null;
}

function splitContentIntoChunks(rawText: string, maxChunkLen = 900, maxChunks = 3): string[] {
  const clean = rawText.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
  if (clean.length <= maxChunkLen) return [clean];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < clean.length && chunks.length < maxChunks) {
    let end = Math.min(cursor + maxChunkLen, clean.length);
    if (end < clean.length) {
      const lastSpace = clean.lastIndexOf(" ", end);
      if (lastSpace > cursor + 300) end = lastSpace;
    }
    const piece = clean.slice(cursor, end).trim();
    if (piece) chunks.push(piece);
    cursor = end;
  }
  return chunks;
}

function toSlug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "tai-lieu-gia-dinh";
}

/** Cho phép thành viên gia đình lưu nội dung quét ảnh / toa thuốc riêng vào Supabase pgvector (drug_documents). */
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập để lưu tài liệu vào tủ thuốc riêng." }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as IngestUserDocPayload;
    const title = (body.title ?? "").trim();
    const content = (body.content ?? "").trim();
    const source = (body.source ?? "").trim() || "Tài liệu / ảnh quét của gia đình";
    const medicineId = body.medicineId || null;

    if (!title || content.length < 20) {
      return NextResponse.json(
        { error: "Vui lòng cung cấp tên thuốc và nội dung hướng dẫn tối thiểu 20 ký tự." },
        { status: 422 },
      );
    }

    const chunks = splitContentIntoChunks(content);
    const embedInputs = chunks.map((chunk, i) => `${title} (Phần ${i + 1})\n${chunk}`);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const embRes = await fetch(`${getMlApiBaseUrl()}/api/rag/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts: embedInputs, is_query: false }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!embRes.ok) {
      return NextResponse.json({ error: "Không tạo được vector nhúng cục bộ từ máy chủ AI." }, { status: 503 });
    }

    const embData = (await embRes.json()) as { embeddings?: number[][] };
    const embeddings = embData.embeddings ?? [];
    if (embeddings.length !== chunks.length) {
      return NextResponse.json({ error: "Số lượng vector nhúng trả về không khớp." }, { status: 500 });
    }

    const slug = `${toSlug(title)}-${Date.now()}`;
    const rows = chunks.map((chunk, idx) => ({
      user_id: user.id,
      medicine_id: medicineId,
      title: chunks.length > 1 ? `${title} — Phần ${idx + 1}` : title,
      content: `${title}\n${chunk}`,
      source,
      metadata: {
        user_uploaded: true,
        slug,
        chunk_index: idx + 1,
      },
      embedding: embeddings[idx],
    }));

    const { error: insertErr } = await supabase.from("drug_documents").insert(rows);
    if (insertErr) {
      return NextResponse.json({ error: `Lỗi lưu tài liệu: ${insertErr.message}` }, { status: 500 });
    }

    return NextResponse.json({ ok: true, chunksInserted: rows.length, title });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể lưu tài liệu gia đình lúc này." },
      { status: 500 },
    );
  }
}
