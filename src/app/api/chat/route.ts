import { NextResponse } from "next/server";
import { getMlApiBaseUrl } from "@/lib/ml/server-proxy";
import { runHybridDrugSearch, type HybridRagHit } from "@/lib/rag/hybrid-retrieval";
import { MEDICAL_DISCLAIMER } from "@/lib/mock-data/knowledge-data";
import {
  analyzeCabinetForMember,
  formatCabinetClinicalSummary,
  hitMatchesMedicine,
  isCabinetOrMemberConditionQuery,
  prioritizeCabinetHits,
  type CabinetAnalysisResult,
} from "@/lib/consult/cabinet-matcher";
import {
  checkMemberSafety,
  extractMentionedDrugsFromQuery,
  isMedicalOrCabinetQuery,
  resolveDdiSafetyAlert,
  type DdiResponseShape,
} from "@/lib/consult/safety-guardrail";
import type { ChatCitation, FamilyMember, Medicine } from "@/types/medical";

interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequestPayload {
  question?: string;
  member?: FamilyMember | null;
  medicines?: Medicine[];
  history?: HistoryMessage[];
  stream?: boolean;
}

interface OllamaChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

const OLLAMA_OPTIONS = {
  temperature: 0.1,
  top_p: 0.85,
  repeat_penalty: 1.15,
  num_predict: 420,
};

const FOREIGN_LEAK_RE =
  /[\u3400-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]|\b(bisa|tidak|dengan|untuk|atau|adalah|harus|karena|juga|dapat|obat|pasien|silakan|sebaiknya|menggunakan|menurunkan|tersebut|dokter|penyakit|mengonsumsi|however|therefore|currently|medication|consult|please)\b/i;

function cleanExcerptText(raw: string): string {
  return raw.replace(/^#+\s*/gm, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function buildOllamaMessages(
  systemPrompt: string,
  userPrompt: string,
  history?: HistoryMessage[],
): OllamaChatMessage[] {
  const recent = (history ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0)
    .slice(-6)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 320),
    }));
  return [
    { role: "system", content: systemPrompt },
    ...recent,
    { role: "user", content: userPrompt },
  ];
}

const PRIMARY_OLLAMA_MODEL = process.env.OLLAMA_MODEL || "tu-thuoc-pharmacist";
const FALLBACK_OLLAMA_MODEL = "qwen2.5:3b";

function getOllamaCandidates(): { base: string; models: string[] } {
  const base = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const models = Array.from(new Set([PRIMARY_OLLAMA_MODEL, FALLBACK_OLLAMA_MODEL]));
  return { base, models };
}

async function queryLocalOllama(
  messages: OllamaChatMessage[],
): Promise<{ text: string; modelUsed: string } | null> {
  const { base, models } = getOllamaCandidates();
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, stream: false, options: OLLAMA_OPTIONS, messages }),
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { message?: { content?: string } };
      const text = data.message?.content?.trim();
      if (text) return { text, modelUsed: model };
    } catch {
      // Thử model dự phòng tiếp theo nếu model chính chưa sẵn sàng
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function streamLocalOllama(
  messages: OllamaChatMessage[],
  onDelta: (delta: string) => void,
): Promise<{ text: string; modelUsed: string } | null> {
  const { base, models } = getOllamaCandidates();

  for (const model of models) {
    const controller = new AbortController();
    let firstTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => controller.abort(), 25000);
    const totalTimer = setTimeout(() => controller.abort(), 90000);

    try {
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, stream: true, options: OLLAMA_OPTIONS, messages }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) continue;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";

      const handleLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const parsed = JSON.parse(trimmed) as { message?: { content?: string } };
          const delta = parsed.message?.content;
          if (delta) {
            if (firstTimer) {
              clearTimeout(firstTimer);
              firstTimer = null;
            }
            fullText += delta;
            onDelta(delta);
          }
        } catch {
          // Bỏ qua dòng NDJSON chưa trọn vẹn
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) handleLine(line);
      }
      buffer += decoder.decode();
      if (buffer.trim()) handleLine(buffer);

      const cleaned = fullText.trim();
      if (cleaned) return { text: cleaned, modelUsed: model };
    } catch {
      // Thử model dự phòng tiếp theo nếu lỗi kết nối hoặc 404
    } finally {
      if (firstTimer) clearTimeout(firstTimer);
      clearTimeout(totalTimer);
    }
  }
  return null;
}

function formatDdiSummaryForPrompt(ddi: DdiResponseShape | null): string {
  if (!ddi) return "Chưa phát hiện cảnh báo trùng hoạt chất hay tương tác bất lợi.";
  const items: string[] = [];
  for (const dup of ddi.duplicate_alerts ?? []) {
    items.push(dup.warning_vi);
  }
  for (const alert of (ddi.ddi_alerts ?? []).slice(0, 2)) {
    items.push(`${alert.drug_a} + ${alert.drug_b} (${alert.severity_vi}): ${alert.mechanism_vi} ${alert.recommendation_vi}`);
  }
  return items.length > 0
    ? items.join(" | ").replace(/\bDDInter\b/gi, "cơ sở dữ liệu tương tác thuốc")
    : "Không phát hiện tương tác thuốc bất lợi hay trùng hoạt chất.";
}

function validateAndCleanVietnameseReply(
  rawText: string,
  member: FamilyMember | null | undefined,
  fallbackText: string,
  cabinetAnalysis: CabinetAnalysisResult | null,
): string {
  let cleaned = rawText.trim();
  if (!cleaned) return fallbackText;
  if (FOREIGN_LEAK_RE.test(cleaned)) return fallbackText;
  if (/(\bDDInter\b|quét \d+ cặp chéo|chuẩn hóa \d+ thuốc VN|\*\*5\.\s*Câu hỏi:)/i.test(cleaned)) {
    return fallbackText;
  }

  if (member?.name) {
    const lastWord = member.name.trim().split(/\s+/).pop() ?? "";
    if (lastWord.length >= 3) {
      const dupRe = new RegExp(`${lastWord.slice(0, 2)}${lastWord}`, "gi");
      cleaned = cleaned.replace(dupRe, lastWord);
    }
  }

  if (cabinetAnalysis?.focusLabel) {
    const low = cleaned.toLowerCase();
    for (const item of cabinetAnalysis.otherConditionMeds) {
      const stem = item.medicine.name.toLowerCase().split(/[\s(]+/)[0];
      if (
        stem.length >= 5 &&
        cabinetAnalysis.focusLabel.includes("huyết áp") &&
        new RegExp(`${stem}[^\\n.]*(kiểm soát huyết áp|hạ huyết áp|trị tăng huyết áp|hỗ trợ huyết áp)`, "i").test(low)
      ) {
        return fallbackText;
      }
      if (new RegExp(`${stem}[^\\n.]*không có trong tủ`, "i").test(low)) {
        return fallbackText;
      }
    }
    for (const item of [...cabinetAnalysis.asNeeded, ...cabinetAnalysis.unrelated]) {
      const medLow = item.medicine.name.toLowerCase();
      if (low.includes(`${medLow}`) && new RegExp(`${medLow}[^\\n.]*không có trong tủ`, "i").test(low)) {
        return fallbackText;
      }
    }
    if (cabinetAnalysis.matched.length === 0 && !/(chưa có|không có)/i.test(low)) {
      return fallbackText;
    }
  }

  return cleaned;
}

function buildExtractiveReply(
  question: string,
  member: FamilyMember | null | undefined,
  hits: HybridRagHit[],
  ddi: DdiResponseShape | null,
  cabinetAnalysis: CabinetAnalysisResult | null,
): string {
  if (cabinetAnalysis) {
    const parts = [formatCabinetClinicalSummary(member, cabinetAnalysis)];
    if (ddi?.duplicate_alerts?.length) {
      parts.push(`\n• **Cảnh báo trùng hoạt chất:** ${ddi.duplicate_alerts[0].warning_vi}`);
    }
    if (ddi?.ddi_alerts?.length) {
      const top = ddi.ddi_alerts[0];
      parts.push(`\n• **Tương tác đáng chú ý (${top.severity_vi}):** ${top.drug_a} + ${top.drug_b} — ${top.mechanism_vi}`);
    }
    if (cabinetAnalysis.matched.length > 0 && hits.length > 0) {
      parts.push("\n**Thông tin Dược thư của thuốc phù hợp trong tủ:**");
      for (const h of hits.slice(0, 2)) {
        const cleanBody = cleanExcerptText(h.content.replace(/^.*?\n/, ""));
        parts.push(`• **${h.title}:** ${cleanBody}`);
      }
    }
    return parts.join("\n");
  }

  const parts: string[] = [];
  if (member) {
    parts.push(`Đối chiếu hồ sơ của **${member.name}** (${member.age > 0 ? `${member.age} tuổi` : member.relationship || "Thành viên"}):`);
  }
  if (ddi?.duplicate_alerts?.length) {
    parts.push(`• **Cảnh báo trùng hoạt chất:** ${ddi.duplicate_alerts[0].warning_vi}`);
  }
  if (ddi?.ddi_alerts?.length) {
    const top = ddi.ddi_alerts[0];
    parts.push(`• **Tương tác thuốc (${top.severity_vi}):** ${top.drug_a} + ${top.drug_b} — ${top.mechanism_vi} ${top.recommendation_vi}`);
  }
  if (hits.length > 0) {
    parts.push("\n**Thông tin tra cứu từ Dược thư Quốc gia VN:**");
    for (const h of hits.slice(0, 2)) {
      const cleanBody = cleanExcerptText(h.content.replace(/^.*?\n/, ""));
      parts.push(`• **${h.title}:** ${cleanBody}`);
    }
  } else {
    parts.push(`Chưa tìm thấy mục thuốc khớp trực tiếp với câu hỏi "${question}" trong kho Dược thư hiện có.`);
  }
  return parts.join("\n");
}

function respondStaticSse(payload: Record<string, unknown>, streamMode?: boolean) {
  if (!streamMode) return NextResponse.json(payload);
  const enc = new TextEncoder();
  const text = String(payload.content ?? "");
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(enc.encode(`data: ${JSON.stringify({ meta: payload })}\n\n`));
      for (let i = 0; i < text.length; i += 48) {
        controller.enqueue(enc.encode(`data: ${JSON.stringify({ delta: text.slice(i, i + 48) })}\n\n`));
      }
      controller.enqueue(enc.encode(`data: ${JSON.stringify({ done: true, payload })}\n\n`));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
  });
}

async function extractDrugsViaMl(query: string): Promise<{ drugNames: string[]; ingredients: string[] }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${getMlApiBaseUrl()}/api/ml/extract-drugs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return { drugNames: [], ingredients: [] };
    const data = (await res.json()) as { drug_names?: string[]; canonical_ingredients?: string[] };
    return {
      drugNames: Array.isArray(data.drug_names) ? data.drug_names : [],
      ingredients: Array.isArray(data.canonical_ingredients) ? data.canonical_ingredients : [],
    };
  } catch {
    return { drugNames: [], ingredients: [] };
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as ChatRequestPayload;
  const question = (body.question ?? "").trim();
  if (!question) {
    return NextResponse.json({ error: "Vui lòng nhập câu hỏi cần tư vấn." }, { status: 422 });
  }

  const member = body.member ?? null;
  const medicines = body.medicines ?? [];
  const history = Array.isArray(body.history) ? body.history : [];
  const qLower = question.toLowerCase();
  const mlExtract = await extractDrugsViaMl(question);
  const queryDrugs = Array.from(new Set([...extractMentionedDrugsFromQuery(qLower), ...mlExtract.drugNames]));
  const extractedIngredients = mlExtract.ingredients;
  const isCabinetQuery = isCabinetOrMemberConditionQuery(qLower, queryDrugs.length > 0, member);

  const cabinetAnalysis = isCabinetQuery && medicines.length > 0 ? analyzeCabinetForMember(question, member, medicines) : null;
  let finalHits: HybridRagHit[] = [];
  let sourceModeLabel = "supabase_hybrid";

  if (cabinetAnalysis) {
    if (cabinetAnalysis.focusLabel && cabinetAnalysis.matched.length === 0) {
      const topicQuery = `${cabinetAnalysis.focusLabel} Công dụng`;
      const ragRaw = await runHybridDrugSearch(topicQuery, 4, "hybrid");
      sourceModeLabel = ragRaw.sourceMode;
      const seenSlugs = new Set<string>();
      finalHits = ragRaw.results
        .filter((h) => !h.title.includes("Tác dụng phụ") && (h.vector_score >= 0.42 || h.keyword_score >= 0.25))
        .filter((h) => {
          const slug = String(h.metadata?.slug ?? h.id.split("::")[0]);
          if (seenSlugs.has(slug)) return false;
          seenSlugs.add(slug);
          return true;
        })
        .slice(0, 2);
    } else {
      const targetSource = cabinetAnalysis.focusLabel
        ? cabinetAnalysis.matched
        : [...cabinetAnalysis.matched, ...cabinetAnalysis.asNeeded];
      const targetMeds = targetSource.map((x) => x.medicine).slice(0, 3);
      if (targetMeds.length > 0) {
        const perMedSearches = await Promise.all(
          targetMeds.map(async (med) => {
            const out = await runHybridDrugSearch(`${med.name} ${med.mainPurpose}`, 4, "hybrid");
            sourceModeLabel = out.sourceMode;
            const exact = out.results.find((h) => hitMatchesMedicine(h, med));
            return exact ?? null;
          }),
        );
        finalHits = perMedSearches.filter((h): h is HybridRagHit => h !== null);
      }
      if (finalHits.length === 0) {
        const ragRaw = await runHybridDrugSearch(cabinetAnalysis.expandedRagQuery, 6, "hybrid");
        sourceModeLabel = ragRaw.sourceMode;
        finalHits = prioritizeCabinetHits(ragRaw.results, medicines);
      }
    }
  } else {
    const lastUserMsg = [...history].reverse().find((m) => m.role === "user" && m.content.trim())?.content.trim();
    const baseRagQuery =
      history.length > 0 && queryDrugs.length === 0 && question.length < 90 && lastUserMsg
        ? `${lastUserMsg.slice(0, 140)} ${question}`
        : question;
    const missingIngredients = extractedIngredients.filter((ing) => !qLower.includes(ing.toLowerCase()));
    const ragQuery = missingIngredients.length > 0 ? `${baseRagQuery} ${missingIngredients.join(" ")}` : baseRagQuery;
    const ragRaw = await runHybridDrugSearch(ragQuery, 4, "hybrid");
    sourceModeLabel = ragRaw.sourceMode;
    finalHits = ragRaw.results;
  }

  if (!isMedicalOrCabinetQuery(qLower, finalHits, medicines, queryDrugs.length)) {
    return respondStaticSse({
      engine: "guardrail_reject",
      content: "Tôi là Trợ lý Dược sĩ của hệ thống Tủ Thuốc Gia Đình, chỉ hỗ trợ tra cứu thông tin thuốc, liều dùng, tương tác thuốc và theo dõi lịch uống thuốc dựa trên Dược thư Quốc gia VN.",
      mlInsights: ["Chặn câu hỏi ngoài phạm vi y dược để chống ảo giác thông tin."],
      citations: [],
      disclaimer: MEDICAL_DISCLAIMER,
    }, body.stream);
  }

  let ddiRes: DdiResponseShape | null = null;
  const cabinetMeds = medicines.filter((m) => qLower.includes(m.name.toLowerCase().split(" ")[0])).map((m) => m.name);
  const poolBase = cabinetAnalysis
    ? [...cabinetAnalysis.matched, ...cabinetAnalysis.asNeeded].map((x) => x.medicine.name)
    : medicines.slice(0, 5).map((m) => m.name);
  const ddiPool = Array.from(new Set([...queryDrugs, ...cabinetMeds, ...(queryDrugs.length >= 2 ? [] : poolBase)]));

  if (ddiPool.length >= 2) {
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 5000);
      const resp = await fetch(`${getMlApiBaseUrl()}/api/ml/predict-ddi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drugs: ddiPool, member_name: member?.shortName }),
        signal: c.signal,
      }).finally(() => clearTimeout(t));
      if (resp.ok) ddiRes = (await resp.json()) as DdiResponseShape;
    } catch {
      // Bỏ qua nếu ML server chưa chạy
    }
  }

  const safetyAlert = checkMemberSafety(qLower, member, extractedIngredients) ?? resolveDdiSafetyAlert(ddiRes);
  const contextBlock = finalHits.slice(0, 3).map((h, i) => `[Tài liệu ${i + 1}: ${h.title}]\n${cleanExcerptText(h.content)}`).join("\n\n");
  const systemPrompt =
    "Bạn là Trợ lý Dược sĩ AI của Tủ Thuốc Gia Đình. LUÔN trả lời bằng 100% tiếng Việt chuẩn có dấu; TUYỆT ĐỐI KHÔNG dùng bất kỳ từ tiếng Anh, tiếng Indonesia/Malay (như bisa, tidak, atau, untuk, dengan) hay chữ Hán. Viết chính xác tuyệt đối tên thành viên và tên thuốc. KHÔNG lặp lại tiêu đề 'Câu hỏi hiện tại' hay thuật ngữ kỹ thuật trong câu trả lời. Nếu có 'Phân tích đối chiếu Tủ thuốc', bắt buộc tuân thủ đúng từng mục: KHÔNG gán công dụng thuốc bệnh khác cho bệnh đang hỏi, và KHÔNG nói thuốc đang có trong tủ là không có trong tủ. Trình bày câu trả lời gồm 2 ý ngắn rõ ràng bằng gạch đầu dòng: (1) Kết luận & Lý do (nêu rõ tên thuốc, hoạt chất và cảnh báo/nguy cơ chính dựa trên tài liệu và tương tác thuốc), (2) Khuyến nghị an toàn cho người bệnh.";
  const cabinetSummaryForLlm = cabinetAnalysis ? `\nPhân tích đối chiếu Tủ thuốc:\n${formatCabinetClinicalSummary(member, cabinetAnalysis)}\n` : "";
  const safetyContextLine = safetyAlert ? `\nCảnh báo an toàn hồ sơ: ${safetyAlert.title} — ${safetyAlert.detail}` : "";
  const userPrompt =
    `Hồ sơ thành viên: ${member ? `${member.name}, ${member.age} tuổi, dị ứng: ${(member.allergies ?? []).join(", ") || "Không"}, bệnh nền: ${(member.chronicConditions ?? []).join(", ") || "Không"}` : "Chưa chọn"}\n` +
    `Tủ thuốc hiện có: ${medicines.map((m) => m.name).join(", ") || "Trống"}${cabinetSummaryForLlm}${safetyContextLine}\n` +
    `Kiểm tra tương tác & trùng hoạt chất: ${formatDdiSummaryForPrompt(ddiRes)}\n\nTài liệu tham khảo Dược thư:\n${contextBlock || "Không có tài liệu bổ sung."}\n\nCâu hỏi của người bệnh: ${question}`;

  const ollamaMessages = buildOllamaMessages(systemPrompt, userPrompt, history);
  const fallbackText = buildExtractiveReply(question, member, finalHits, ddiRes, cabinetAnalysis);

  const citations: ChatCitation[] = finalHits.slice(0, 3).map((h, idx) => ({
    id: h.id || `cit-${idx}`,
    title: h.title,
    source: h.source || "Dược thư Quốc gia Việt Nam",
    hybridScore: Number(Math.min(0.99, Math.max(h.vector_score, h.rrf_score * 30)).toFixed(2)),
    excerpt: cleanExcerptText(h.content).slice(0, 220),
  }));

  const baseInsights: string[] = [];
  if (member?.cluster?.label) baseInsights.push(`Nhóm hành vi ML #3: ${member.cluster.label} (${member.cluster.adherenceRate}%).`);
  if (ddiRes?.top_factors_vi?.length) baseInsights.push(ddiRes.top_factors_vi[0]);

  if (body.stream) {
    const enc = new TextEncoder();
    const sseStream = new ReadableStream({
      async start(controller) {
        const emit = (data: Record<string, unknown>) => {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
        };
        emit({ meta: { safetyAlert, citations, mlInsights: baseInsights, disclaimer: MEDICAL_DISCLAIMER } });

        let streamed = "";
        const ollamaOut = await streamLocalOllama(ollamaMessages, (delta) => {
          streamed += delta;
          emit({ delta });
        });

        const rawOllama = ollamaOut?.text && streamed.trim() ? streamed.trim() : null;
        const validated = rawOllama
          ? validateAndCleanVietnameseReply(rawOllama, member, fallbackText, cabinetAnalysis)
          : fallbackText;

        const usedOllama = Boolean(rawOllama && validated !== fallbackText);
        const modelUsed = usedOllama ? ollamaOut?.modelUsed ?? PRIMARY_OLLAMA_MODEL : undefined;
        if (!rawOllama) {
          for (let i = 0; i < validated.length; i += 48) {
            emit({ delta: validated.slice(i, i + 48) });
          }
        } else if (validated !== rawOllama) {
          emit({ replace: validated });
        }

        const mlInsights = [
          ...baseInsights,
          `Truy xuất Hybrid RAG (${sourceModeLabel}) · Sinh câu trả lời: ${usedOllama ? `Ollama Local LLM (${modelUsed})` : "Extractive Hybrid RAG"}.`,
        ];

        emit({
          done: true,
          payload: {
            engine: usedOllama ? "ollama_local" : "extractive_hybrid_rag",
            llmModel: modelUsed,
            safetyAlert,
            content: validated,
            mlInsights,
            citations,
            disclaimer: MEDICAL_DISCLAIMER,
          },
        });
        controller.close();
      },
    });
    return new Response(sseStream, {
      headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
    });
  }

  const ollamaRes = await queryLocalOllama(ollamaMessages);
  const ollamaText = ollamaRes?.text ?? null;
  const content = ollamaText
    ? validateAndCleanVietnameseReply(ollamaText, member, fallbackText, cabinetAnalysis)
    : fallbackText;
  const usedOllama = Boolean(ollamaText && content !== fallbackText);
  const modelUsed = usedOllama ? ollamaRes?.modelUsed ?? PRIMARY_OLLAMA_MODEL : undefined;
  const mlInsights = [
    ...baseInsights,
    `Truy xuất Hybrid RAG (${sourceModeLabel}) · Sinh câu trả lời: ${usedOllama ? `Ollama Local LLM (${modelUsed})` : "Extractive Hybrid RAG"}.`,
  ];

  return NextResponse.json({
    engine: usedOllama ? "ollama_local" : "extractive_hybrid_rag",
    llmModel: modelUsed,
    safetyAlert,
    content,
    mlInsights,
    citations,
    disclaimer: MEDICAL_DISCLAIMER,
  });
}
