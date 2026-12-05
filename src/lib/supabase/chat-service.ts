import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage, ChatSession, FamilyMember } from "@/types/medical";
import {
  buildLocalFallbackTurn,
  isMissingChatTableError,
  mapDbChatMessage,
  readLocalChatSessions,
  writeLocalChatSessions,
  type DbChatMessage,
  type DbChatSession,
} from "./chat-local-fallback";

export { writeLocalChatSessions };

/** Tải danh sách phiên tư vấn kèm tin nhắn từ Supabase (hoặc local fallback nếu chưa chạy SQL). */
export async function fetchChatSessions(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ sessions: ChatSession[]; usingLocalFallback: boolean }> {
  const { data: sessionRows, error: sessionErr } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (sessionErr) {
    if (isMissingChatTableError(sessionErr)) {
      return { sessions: readLocalChatSessions(userId), usingLocalFallback: true };
    }
    throw new Error(sessionErr.message);
  }

  const rows = (sessionRows ?? []) as DbChatSession[];
  if (rows.length === 0) return { sessions: [], usingLocalFallback: false };

  const { data: messageRows, error: msgErr } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("user_id", userId)
    .in("session_id", rows.map((s) => s.id))
    .order("created_at", { ascending: true });

  if (msgErr) {
    if (isMissingChatTableError(msgErr)) {
      return { sessions: readLocalChatSessions(userId), usingLocalFallback: true };
    }
    throw new Error(msgErr.message);
  }

  const grouped = new Map<string, ChatMessage[]>();
  for (const row of (messageRows ?? []) as DbChatMessage[]) {
    const list = grouped.get(row.session_id) ?? [];
    list.push(mapDbChatMessage(row));
    grouped.set(row.session_id, list);
  }

  return {
    sessions: rows.map((r) => ({
      id: r.id,
      familyMemberId: r.family_member_id,
      memberNameSnapshot: r.member_name_snapshot,
      title: r.title,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      messages: grouped.get(r.id) ?? [],
    })),
    usingLocalFallback: false,
  };
}

/** Tạo phiên mới (nếu chưa có) và lưu cặp tin nhắn hỏi/đáp vào Supabase. */
export async function persistChatTurnDb(
  supabase: SupabaseClient,
  userId: string,
  params: {
    existingSessionId: string | null;
    member: FamilyMember | null;
    title: string;
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
  },
): Promise<{
  session: ChatSession;
  savedMessages: [ChatMessage, ChatMessage];
  usingLocalFallback: boolean;
}> {
  const { existingSessionId, member, title, userMessage, assistantMessage } = params;
  let sessionRow: DbChatSession | null = null;

  if (!existingSessionId) {
    const { data, error } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: userId,
        family_member_id: member?.id ?? null,
        member_name_snapshot: member?.shortName ?? null,
        title,
      })
      .select("*")
      .single();
    if (error || !data) {
      if (isMissingChatTableError(error)) return buildLocalFallbackTurn(params);
      throw new Error(error?.message ?? "Không tạo được phiên trò chuyện.");
    }
    sessionRow = data as DbChatSession;
  }

  const targetSessionId = existingSessionId ?? sessionRow!.id;
  const { data: msgData, error: msgError } = await supabase
    .from("chat_messages")
    .insert([
      {
        session_id: targetSessionId,
        user_id: userId,
        role: "user",
        content: userMessage.content,
        member_name: userMessage.memberName ?? null,
        safety_alert: null,
        citations: [],
        disclaimer: null,
      },
      {
        session_id: targetSessionId,
        user_id: userId,
        role: "assistant",
        content: assistantMessage.content,
        member_name: assistantMessage.memberName ?? null,
        safety_alert: assistantMessage.safetyAlert ?? null,
        citations: assistantMessage.citations ?? [],
        disclaimer: assistantMessage.disclaimer ?? null,
      },
    ])
    .select("*");

  if (msgError || !msgData || msgData.length < 2) {
    if (isMissingChatTableError(msgError)) {
      return buildLocalFallbackTurn({ ...params, sessionId: targetSessionId });
    }
    throw new Error(msgError?.message ?? "Không lưu được tin nhắn tư vấn.");
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("chat_sessions")
    .update({ updated_at: nowIso })
    .eq("id", targetSessionId)
    .eq("user_id", userId);

  const dbRows = msgData as DbChatMessage[];
  const savedUserRow = dbRows.find((r) => r.role === "user") ?? dbRows[0];
  const savedAiRow = dbRows.find((r) => r.role === "assistant") ?? dbRows[1];
  const savedPair: [ChatMessage, ChatMessage] = [
    mapDbChatMessage(savedUserRow),
    mapDbChatMessage(savedAiRow),
  ];

  return {
    session: {
      id: targetSessionId,
      familyMemberId: sessionRow?.family_member_id ?? member?.id ?? null,
      memberNameSnapshot: sessionRow?.member_name_snapshot ?? member?.shortName ?? null,
      title: sessionRow?.title ?? title,
      createdAt: sessionRow?.created_at ?? nowIso,
      updatedAt: nowIso,
      messages: savedPair,
    },
    savedMessages: savedPair,
    usingLocalFallback: false,
  };
}

export async function deleteChatSessionDb(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  usingLocalFallback: boolean,
): Promise<void> {
  if (usingLocalFallback || sessionId.startsWith("local-")) return;
  const { error } = await supabase
    .from("chat_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", userId);
  if (error && !isMissingChatTableError(error)) throw new Error(error.message);
}
