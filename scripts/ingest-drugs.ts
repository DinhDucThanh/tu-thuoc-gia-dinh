/**
 * Đường ống Ingestion kho Dược thư VN (data/drugs/*.md) vào Supabase pgvector (drug_documents).
 * Tự chủ 100%: dùng Embedding 768 chiều cục bộ từ FastAPI (POST /api/rag/embed), không dùng API key AI bên ngoài.
 * Chạy bằng Node v22+: `node scripts/ingest-drugs.ts`
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const out: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return out;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return out;
}

interface DrugChunk {
  title: string;
  content: string;
  source: string;
  metadata: Record<string, unknown>;
}

function parseAndChunkMarkdown(filePath: string): DrugChunk[] {
  const raw = fs.readFileSync(filePath, "utf8");
  const slug = path.basename(filePath, ".md");
  const lines = raw.split(/\r?\n/);

  let drugTitle = slug;
  let genericName = "";
  let category = "Thuốc gia đình";
  let source = "Dược thư Quốc gia Việt Nam";

  for (const line of lines.slice(0, 12)) {
    if (line.startsWith("# ")) drugTitle = line.slice(2).trim();
    else if (line.startsWith("- Hoạt chất:")) genericName = line.split(":").slice(1).join(":").trim();
    else if (line.startsWith("- Nhóm thuốc:")) category = line.split(":").slice(1).join(":").trim();
    else if (line.startsWith("- Nguồn:")) source = line.split(":").slice(1).join(":").trim();
  }

  const sections = raw.split(/\n(?=##\s+)/);
  const chunks: DrugChunk[] = [];
  sections.forEach((sec, idx) => {
    const trimmed = sec.trim();
    if (!trimmed) return;
    const secLines = trimmed.split(/\r?\n/);
    const heading = secLines[0].replace(/^#+\s*/, "").trim();
    const body = secLines.slice(1).join("\n").trim();
    if (idx === 0 && body.length < 20) return;

    chunks.push({
      title: idx > 0 ? `${drugTitle} — ${heading}` : drugTitle,
      content: idx > 0 ? `${drugTitle} (${genericName}) · ${heading}\n${body}` : trimmed,
      source,
      metadata: {
        slug,
        drug_title: drugTitle,
        generic_name: genericName,
        category,
        section: heading,
        chunk_index: idx,
      },
    });
  });

  return chunks;
}

async function embedBatchLocal(mlApiUrl: string, texts: string[]): Promise<number[][]> {
  const res = await fetch(`${mlApiUrl}/api/rag/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts, is_query: false }),
  });
  if (!res.ok) {
    throw new Error(`Lỗi gọi ${mlApiUrl}/api/rag/embed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { embeddings: number[][] };
  return data.embeddings;
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run");
  const env = { ...loadEnvLocal(), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const mlApiUrl = (env.ML_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

  const drugsDir = path.resolve(process.cwd(), "data", "drugs");
  if (!fs.existsSync(drugsDir)) {
    throw new Error(`Không tìm thấy thư mục ${drugsDir}. Hãy chạy generate_vn_drug_docs.py trước.`);
  }

  const files = fs.readdirSync(drugsDir).filter((f) => f.endsWith(".md")).sort();
  const allChunks = files.flatMap((f) => parseAndChunkMarkdown(path.join(drugsDir, f)));
  console.log(`Đã tách ${files.length} tài liệu thuốc thành ${allChunks.length} chunks có cấu trúc.`);

  if (isDryRun) {
    const sampleVectors = await embedBatchLocal(
      mlApiUrl,
      allChunks.slice(0, 24).map((c) => c.content),
    );
    const dims = sampleVectors[0]?.length ?? 0;
    console.log(`[DRY RUN] Đã tạo thử ${sampleVectors.length} vector (${dims} chiều) qua ${mlApiUrl}/api/rag/embed. Bỏ qua bước ghi Supabase.`);
    return;
  }

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc key Supabase trong .env.local");
  }

  if (!env.SUPABASE_SERVICE_ROLE_KEY && (!env.INGEST_EMAIL || !env.INGEST_PASSWORD)) {
    throw new Error(
      "Thiếu SUPABASE_SERVICE_ROLE_KEY (hoặc cặp INGEST_EMAIL + INGEST_PASSWORD) trong .env.local. " +
        "Với NEXT_PUBLIC_SUPABASE_ANON_KEY đơn thuần, RLS chặn ghi tài liệu dùng chung (user_id = null). " +
        "Hãy bổ sung SUPABASE_SERVICE_ROLE_KEY vào .env.local rồi chạy lại lệnh.",
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Đăng nhập nếu chỉ có anon key và biến môi trường cung cấp tài khoản ingest
  let ownerId: string | null = null;
  if (!env.SUPABASE_SERVICE_ROLE_KEY && env.INGEST_EMAIL && env.INGEST_PASSWORD) {
    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email: env.INGEST_EMAIL,
      password: env.INGEST_PASSWORD,
    });
    if (authErr) throw new Error(`Đăng nhập Supabase thất bại: ${authErr.message}`);
    ownerId = authData.user?.id ?? null;
  }

  // Xóa tài liệu dùng chung cũ trước khi nạp mới bằng service role để tránh trùng lặp
  if (env.SUPABASE_SERVICE_ROLE_KEY && ownerId === null) {
    const { error: delErr } = await supabase.from("drug_documents").delete().is("user_id", null);
    if (delErr) {
      throw new Error(`Lỗi xóa tài liệu dùng chung cũ trong drug_documents: ${delErr.message}`);
    }
    console.log("Đã dọn sạch tài liệu dùng chung cũ (user_id IS NULL) trước khi nạp mới.");
  }

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const batchSize = 16;
  let inserted = 0;
  for (let i = 0; i < allChunks.length; i += batchSize) {
    const batch = allChunks.slice(i, i + batchSize);
    const embeddings = await embedBatchLocal(
      mlApiUrl,
      batch.map((c) => c.content),
    );
    const rows = batch.map((c, idx) => ({
      user_id: ownerId,
      title: c.title,
      content: c.content,
      source: c.source,
      metadata: c.metadata,
      embedding: embeddings[idx],
    }));

    let lastErr: string | null = null;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      try {
        const { error } = await supabase.from("drug_documents").insert(rows);
        if (!error) {
          lastErr = null;
          break;
        }
        lastErr = error.message;
      } catch (err) {
        lastErr = err instanceof Error ? err.message : String(err);
      }
      if (attempt < 4) await sleep(1000 * attempt);
    }

    if (lastErr) {
      throw new Error(
        `Lỗi ghi vào drug_documents (batch ${i}): ${lastErr}. ` +
          `Nếu bật RLS không dùng SUPABASE_SERVICE_ROLE_KEY, hãy truyền INGEST_EMAIL + INGEST_PASSWORD hoặc chạy trực tiếp bằng service role.`,
      );
    }
    inserted += rows.length;
    console.log(`  -> Đã nạp ${inserted}/${allChunks.length} chunks vào Supabase pgvector`);
  }

  console.log("Hoàn tất nạp kho Dược thư VN vào Supabase drug_documents!");
}

main().catch((err) => {
  console.error("[INGEST ERROR]", err);
  process.exit(1);
});
