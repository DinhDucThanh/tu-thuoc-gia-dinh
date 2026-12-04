import { formatClockHHMM } from "@/lib/supabase/care-mappers";
import type {
  ChatCitation,
  ChatMessage,
  ChatSafetyAlert,
  ChatSession,
  FamilyMember,
} from "@/types/medical";

export interface DbChatSession {
  id: string;
  user_id: string;
  family_member_id: string | null;
  member_name_snapshot: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface DbChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: "user" | "assistant";
  content: string;
  member_name: string | null;
  safety_alert: ChatSafetyAlert | null;
  citations: ChatCitation[] | null;
  disclaimer: string | null;
  created_at: string;
}

export function mapDbChatMessage(row: DbChatMessage): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    timestampLabel: formatClockHHMM(row.created_at),
    createdAt: row.created_at,
    memberName: row.member_name ?? undefined,
    safetyAlert: row.safety_alert ?? undefined,
    citations: Array.isArray(row.citations) ? row.citations : undefined,
    disclaimer: row.disclaimer ?? undefined,
  };
}

const LOCAL_STORAGE_PREFIX = "tu_thuoc_chat_sessions_v1_";

export function isMissingChatTableError(
  err: { code?: string; message?: string } | null,
): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("chat_sessions") ||
    msg.includes("chat_messages") ||
    msg.includes("schema cache") ||
    msg.includes("does not exist")
  );
}

export function readLocalChatSessions(userId: string): ChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalChatSessions(userId: string, sessions: ChatSession[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${userId}`, JSON.stringify(sessions));
  } catch {
    // Bỏ qua nếu bộ nhớ trình duyệt bị đầy hoặc bị chặn.
  }
}

export function buildLocalFallbackTurn(params: {
  sessionId?: string | null;
  member: FamilyMember | null;
  title: string;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}): {
  session: ChatSession;
  savedMessages: [ChatMessage, ChatMessage];
  usingLocalFallback: true;
} {
  const nowIso = new Date().toISOString();
  const savedMessages: [ChatMessage, ChatMessage] = [
    params.userMessage,
    params.assistantMessage,
  ];
  return {
    session: {
      id: params.sessionId || `local-${crypto.randomUUID()}`,
      familyMemberId: params.member?.id ?? null,
      memberNameSnapshot: params.member?.shortName ?? null,
      title: params.title,
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: savedMessages,
    },
    savedMessages,
    usingLocalFallback: true,
  };
}
