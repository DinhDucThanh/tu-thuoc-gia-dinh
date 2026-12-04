"use client";

import * as React from "react";
import {
  buildPersonalizedPharmacistReply,
  deriveSessionTitle,
} from "@/lib/consult/pharmacist-helpers";
import { formatClockHHMM } from "@/lib/supabase/care-mappers";
import {
  deleteChatSessionDb,
  fetchChatSessions,
  persistChatTurnDb,
  writeLocalChatSessions,
} from "@/lib/supabase/chat-service";
import { createClient } from "@/lib/supabase/client";
import type { ChatMessage, ChatSession, FamilyMember, Medicine } from "@/types/medical";

interface UseChatSessionsArgs {
  userId: string | null;
  member: FamilyMember | null;
  allMembers: FamilyMember[];
  medicines: Medicine[];
  initialQuery: string;
  hasUrlMember: boolean;
  onSelectMember: (id: string) => void;
}

interface StreamingTurnState {
  targetSessionId: string | null;
  user: ChatMessage;
  assistant: ChatMessage;
}

interface ChatSseEvent {
  meta?: Partial<ChatMessage>;
  delta?: string;
  replace?: string;
  done?: boolean;
  payload?: Partial<ChatMessage>;
}

function mergeSessionTurn(
  prev: ChatSession[],
  targetSessionId: string | null,
  savedSession: ChatSession,
  savedMessages: [ChatMessage, ChatMessage],
): ChatSession[] {
  const exists = targetSessionId && prev.some((s) => s.id === targetSessionId);
  const next = exists
    ? prev.map((s) =>
        s.id === targetSessionId
          ? { ...s, updatedAt: savedSession.updatedAt, messages: [...s.messages, ...savedMessages] }
          : s,
      )
    : [savedSession, ...prev];
  return [...next].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function consumeChatSse(
  body: ReadableStream<Uint8Array>,
  baseAiMsg: ChatMessage,
  onPatch: (patch: Partial<ChatMessage>, appendDelta?: string) => void,
): Promise<ChatMessage> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";
  let finalMsg: ChatMessage = { ...baseAiMsg };

  const processBlock = (block: string) => {
    const dataLine = block
      .split(/\r?\n/)
      .find((line) => line.startsWith("data:"));
    if (!dataLine) return;
    try {
      const ev = JSON.parse(dataLine.slice(5).trim()) as ChatSseEvent;
      if (ev.meta) {
        finalMsg = {
          ...finalMsg,
          safetyAlert: ev.meta.safetyAlert,
          mlInsights: ev.meta.mlInsights,
          citations: ev.meta.citations,
          disclaimer: ev.meta.disclaimer,
        };
        onPatch(ev.meta);
      }
      if (typeof ev.delta === "string" && ev.delta) {
        accumulated += ev.delta;
        finalMsg = { ...finalMsg, content: accumulated };
        onPatch({}, ev.delta);
      }
      if (typeof ev.replace === "string") {
        accumulated = ev.replace;
        finalMsg = { ...finalMsg, content: ev.replace };
        onPatch({ content: ev.replace });
      }
      if (ev.done && ev.payload) {
        finalMsg = {
          ...finalMsg,
          content: ev.payload.content ?? accumulated,
          safetyAlert: ev.payload.safetyAlert ?? finalMsg.safetyAlert,
          mlInsights: ev.payload.mlInsights ?? finalMsg.mlInsights,
          citations: ev.payload.citations ?? finalMsg.citations,
          disclaimer: ev.payload.disclaimer ?? finalMsg.disclaimer,
        };
      }
    } catch {
      // Bỏ qua frame lỗi định dạng
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";
    for (const block of blocks) processBlock(block);
  }
  buffer += decoder.decode();
  if (buffer.trim()) processBlock(buffer);
  return finalMsg;
}

/** Quản lý danh sách phiên tư vấn, streaming từng token và đồng bộ Supabase. */
export function useChatSessions({
  userId, member, allMembers, medicines, initialQuery, hasUrlMember, onSelectMember,
}: UseChatSessionsArgs) {
  const [sessions, setSessions] = React.useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);
  const [loadedForUserId, setLoadedForUserId] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [streamingTurn, setStreamingTurn] = React.useState<StreamingTurnState | null>(null);
  const [chatError, setChatError] = React.useState<string | null>(null);
  const [usingLocalFallback, setUsingLocalFallback] = React.useState(false);
  const loadingSessions = Boolean(userId) && loadedForUserId !== userId;

  const counterRef = React.useRef(1);
  const consumedQueryRef = React.useRef<string>("");

  const sendQuestion = React.useCallback(
    async (rawText: string, forceNewSession = false) => {
      const trimmed = rawText.trim();
      if (!trimmed || sending) return;
      setSending(true);
      setChatError(null);

      const clock = formatClockHHMM(new Date());
      const seq = ++counterRef.current;
      const targetSessionId = forceNewSession ? null : activeSessionId;
      const currentSession = targetSessionId ? sessions.find((s) => s.id === targetSessionId) : null;
      const history = (currentSession?.messages ?? []).slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const userMsg: ChatMessage = {
        id: `temp-user-${seq}`,
        role: "user",
        content: trimmed,
        timestampLabel: clock,
        memberName: member?.name,
      };
      const baseAiMsg: ChatMessage = {
        id: `temp-ai-${seq}`,
        role: "assistant",
        content: "",
        timestampLabel: clock,
        memberName: member?.name,
      };
      setStreamingTurn({ targetSessionId, user: userMsg, assistant: baseAiMsg });

      let aiMsg: ChatMessage;
      try {
        const chatRes = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: trimmed, member, medicines, history, stream: true }),
        });
        if (!chatRes.ok) throw new Error("Fallback cục bộ");
        const contentType = chatRes.headers.get("content-type") ?? "";
        if (contentType.includes("text/event-stream") && chatRes.body) {
          aiMsg = await consumeChatSse(chatRes.body, baseAiMsg, (patch, delta) => {
            setStreamingTurn((prev) =>
              prev
                ? {
                    ...prev,
                    assistant: {
                      ...prev.assistant,
                      ...patch,
                      content: delta ? `${prev.assistant.content}${delta}` : prev.assistant.content,
                    },
                  }
                : null,
            );
          });
        } else {
          const chatData = (await chatRes.json()) as Partial<ChatMessage>;
          aiMsg = { ...baseAiMsg, ...chatData, content: chatData.content ?? "" };
        }
      } catch {
        aiMsg = buildPersonalizedPharmacistReply(trimmed, member, medicines, clock, seq);
      }

      try {
        if (!userId) throw new Error("Phiên đăng nhập chưa sẵn sàng. Vui lòng tải lại trang.");
        const result = await persistChatTurnDb(createClient(), userId, {
          existingSessionId: targetSessionId,
          member,
          title: deriveSessionTitle(trimmed),
          userMessage: userMsg,
          assistantMessage: aiMsg,
        });
        setUsingLocalFallback(result.usingLocalFallback);
        setSessions((prev) => {
          const sorted = mergeSessionTurn(prev, targetSessionId, result.session, result.savedMessages);
          if (result.usingLocalFallback) writeLocalChatSessions(userId, sorted);
          return sorted;
        });
        setActiveSessionId(result.session.id);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : "Không thể gửi câu hỏi lúc này.");
      } finally {
        setStreamingTurn(null);
        setSending(false);
      }
    },
    [activeSessionId, medicines, member, sending, sessions, userId],
  );

  React.useEffect(() => {
    if (!userId) return;
    let active = true;

    void fetchChatSessions(createClient(), userId)
      .then((res) => {
        if (!active) return;
        setSessions(res.sessions);
        setUsingLocalFallback(res.usingLocalFallback);
        if (!initialQuery.trim() && res.sessions.length > 0 && !hasUrlMember) {
          const latest = res.sessions[0];
          setActiveSessionId(latest.id);
          if (latest.familyMemberId && allMembers.some((m) => m.id === latest.familyMemberId)) {
            onSelectMember(latest.familyMemberId);
          }
        }
      })
      .catch((err) => {
        if (active) setChatError(err instanceof Error ? err.message : "Không tải được lịch sử.");
      })
      .finally(() => {
        if (active) setLoadedForUserId(userId);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  React.useEffect(() => {
    const trimmed = initialQuery.trim();
    if (!userId || loadingSessions || !trimmed || consumedQueryRef.current === trimmed) return;
    consumedQueryRef.current = trimmed;
    void sendQuestion(trimmed, true);
  }, [initialQuery, loadingSessions, sendQuestion, userId]);

  const startNewChat = React.useCallback(() => {
    setActiveSessionId(null);
    setChatError(null);
  }, []);

  const selectSession = React.useCallback(
    (session: ChatSession) => {
      setActiveSessionId(session.id);
      setChatError(null);
      if (session.familyMemberId && allMembers.some((m) => m.id === session.familyMemberId)) {
        onSelectMember(session.familyMemberId);
      }
    },
    [allMembers, onSelectMember],
  );

  const deleteSession = React.useCallback(
    async (sessionId: string) => {
      setChatError(null);
      const nextSessions = sessions.filter((s) => s.id !== sessionId);
      setSessions(nextSessions);
      if (activeSessionId === sessionId) setActiveSessionId(null);
      if (userId && usingLocalFallback) writeLocalChatSessions(userId, nextSessions);
      if (!userId) return;
      try {
        await deleteChatSessionDb(createClient(), userId, sessionId, usingLocalFallback);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : "Không xóa được cuộc trò chuyện.");
      }
    },
    [activeSessionId, sessions, userId, usingLocalFallback],
  );

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const activeMessages = React.useMemo(() => {
    const base = activeSession?.messages ?? [];
    if (streamingTurn && streamingTurn.targetSessionId === activeSessionId) {
      return [...base, streamingTurn.user, streamingTurn.assistant];
    }
    return base;
  }, [activeSession, activeSessionId, streamingTurn]);

  return {
    sessions,
    activeSession,
    activeSessionId,
    activeMessages,
    loadingSessions,
    sending,
    chatError,
    startNewChat,
    selectSession,
    deleteSession,
    sendQuestion: (text: string) => sendQuestion(text, false),
  };
}
