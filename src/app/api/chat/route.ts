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

async function queryLocalOllama(messages: OllamaChatMessage[]): Promise<string | null> {
  const ollamaBase = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${ollamaBase}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: 0.2, num_predict: 420 },
        messages,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function streamLocalOllama(
  messages: OllamaChatMessage[],
  onDelta: (delta: string) => void,
): Promise<string | null> {
  const ollamaBase = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";
  const controller = new AbortController();
  let firstTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => controller.abort(), 25000);
  const totalTimer = setTimeout(() => controller.abort(), 90000);

  try {
    const res = await fetch(`${ollamaBase}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: true,
        options: { temperature: 0.2, num_predict: 420 },
        messages,
      }),
      signal: controller.signal,
    });
    if (!res.ok || !res.body) return null;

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

    return fullText.trim() || null;
  } catch {
    return null;
  } finally {
    if (firstTimer) clearTimeout(firstTimer);
    clearTimeout(totalTimer);
  }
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
    if (hits.length > 0) {
      parts.push("\n**Thông tin Dược thư của các thuốc trong tủ:**");
      for (const h of hits.slice(0, 3)) {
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
  const queryDrugs = extractMentionedDrugsFromQuery(qLower);
  const isCabinetQuery = isCabinetOrMemberConditionQuery(qLower, queryDrugs.length > 0, member);

  const cabinetAnalysis = isCabinetQuery && medicines.length > 0 ? analyzeCabinetForMember(question, member, medicines) : null;
  let finalHits: HybridRagHit[] = [];
  let sourceModeLabel = "supabase_hybrid";

  if (cabinetAnalysis) {
    const targetMeds = [...cabinetAnalysis.matched, ...cabinetAnalysis.asNeeded].map((x) => x.medicine).slice(0, 3);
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
  } else {
    const lastUserMsg = [...history].reverse().find((m) => m.role === "user" && m.content.trim())?.content.trim();
    const ragQuery =
      history.length > 0 && queryDrugs.length === 0 && question.length < 90 && lastUserMsg
        ? `${lastUserMsg.slice(0, 140)} ${question}`
        : question;
    const ragRaw = await runHybridDrugSearch(ragQuery, 4, "hybrid");
    sourceModeLabel = ragRaw.sourceMode;
    finalHits = ragRaw.results;
  }

  if (!isMedicalOrCabinetQuery(qLower, finalHits, medicines)) {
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

  const safetyAlert = checkMemberSafety(qLower, member) ?? resolveDdiSafetyAlert(ddiRes);
  const contextBlock = finalHits.slice(0, 3).map((h, i) => `[Tài liệu ${i + 1}: ${h.title}]\n${cleanExcerptText(h.content)}`).join("\n\n");
  const systemPrompt =
    "Bạn là Trợ lý Dược sĩ AI tự chủ của Tủ Thuốc Gia Đình. Chỉ tư vấn các thuốc có trong tủ thuốc hoặc câu hỏi người dùng; tuyệt đối không gợi ý thuốc ngoài tủ khi người dùng hỏi về tủ thuốc, và không dùng thuật ngữ kỹ thuật nội bộ (như ML #1..4, RRF, pgvector, DDI). Trình bày ngắn gọn, rõ ràng bằng tiếng Việt.";
  const cabinetSummaryForLlm = cabinetAnalysis ? `\nPhân tích đối chiếu Tủ thuốc:\n${formatCabinetClinicalSummary(member, cabinetAnalysis)}\n` : "";
  const userPrompt =
    `Hồ sơ thành viên: ${member ? `${member.name}, ${member.age} tuổi, dị ứng: ${(member.allergies ?? []).join(", ") || "Không"}, bệnh nền: ${(member.chronicConditions ?? []).join(", ") || "Không"}` : "Chưa chọn"}\n` +
    `Tủ thuốc hiện có: ${medicines.map((m) => m.name).join(", ") || "Trống"}${cabinetSummaryForLlm}\n` +
    `Cảnh báo an toàn dùng thuốc: ${ddiRes?.top_factors_vi?.join(" | ") || "Chưa có cảnh báo"}\n\nTài liệu Hybrid RAG:\n${contextBlock}\n\nCâu hỏi hiện tại: ${question}`;

  const ollamaMessages = buildOllamaMessages(systemPrompt, userPrompt, history);
  const modelName = process.env.OLLAMA_MODEL || "qwen2.5:3b";

  const citations: ChatCitation[] = finalHits.slice(0, 3).map((h, idx) => ({
    id: h.id || `cit-${idx}`,
    title: h.title,
    source: `${h.source} (${sourceModeLabel === "supabase_hybrid" ? "Supabase Hybrid" : "Local Hybrid"})`,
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
        emit({
          meta: {
            safetyAlert,
            citations,
            mlInsights: baseInsights,
            disclaimer: MEDICAL_DISCLAIMER,
          },
        });

        let streamed = "";
        const ollamaOut = await streamLocalOllama(ollamaMessages, (delta) => {
          streamed += delta;
          emit({ delta });
        });

        const usedOllama = Boolean(ollamaOut && streamed.trim());
        const content = usedOllama
          ? streamed.trim()
          : buildExtractiveReply(question, member, finalHits, ddiRes, cabinetAnalysis);

        if (!usedOllama) {
          for (let i = 0; i < content.length; i += 48) {
            emit({ delta: content.slice(i, i + 48) });
          }
        }

        const mlInsights = [
          ...baseInsights,
          `Truy xuất Hybrid RAG (${sourceModeLabel}) · Sinh câu trả lời: ${usedOllama ? `Ollama Local LLM (${modelName})` : "Extractive Hybrid RAG"}.`,
        ];

        emit({
          done: true,
          payload: {
            engine: usedOllama ? "ollama_local" : "extractive_hybrid_rag",
            safetyAlert,
            content,
            mlInsights,
            citations,
            disclaimer: MEDICAL_DISCLAIMER,
          },
        });
        controller.close();
      },
    });
    return new Response(sseStream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const ollamaText = await queryLocalOllama(ollamaMessages);
  const content = ollamaText ?? buildExtractiveReply(question, member, finalHits, ddiRes, cabinetAnalysis);
  const mlInsights = [
    ...baseInsights,
    `Truy xuất Hybrid RAG (${sourceModeLabel}) · Sinh câu trả lời: ${ollamaText ? `Ollama Local LLM (${modelName})` : "Extractive Hybrid RAG"}.`,
  ];

  return NextResponse.json({
    engine: ollamaText ? "ollama_local" : "extractive_hybrid_rag",
    safetyAlert,
    content,
    mlInsights,
    citations,
    disclaimer: MEDICAL_DISCLAIMER,
  });
}
