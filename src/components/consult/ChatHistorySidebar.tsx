"use client";

import { History, MessageSquare, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSessionTimeLabel } from "@/lib/consult/pharmacist-helpers";
import { cn } from "@/lib/utils";
import type { ChatSession } from "@/types/medical";

interface ChatHistorySidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  todayIso: string;
  loading: boolean;
  onNewChat: () => void;
  onSelectSession: (session: ChatSession) => void;
  onDeleteSession: (sessionId: string) => void;
}

/** Danh sách các phiên tư vấn Dược sĩ kèm nút tạo mới và xóa phiên. */
export function ChatHistorySidebar({
  sessions,
  activeSessionId,
  todayIso,
  loading,
  onNewChat,
  onSelectSession,
  onDeleteSession,
}: ChatHistorySidebarProps) {
  return (
    <aside className="surface-apothecary flex flex-col gap-3 rounded-[20px] p-3.5">
      <Button
        type="button"
        onClick={onNewChat}
        className="min-h-[44px] w-full justify-center rounded-xl bg-[#1B4332] px-3.5 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
      >
        <Plus className="h-4 w-4 shrink-0" />
        <span>Cuộc trò chuyện mới</span>
      </Button>

      <div className="flex items-center justify-between border-b border-[#E3DDD2] pb-2">
        <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#14281D]">
          <History className="h-4 w-4 text-[#C85A32]" />
          <span>Lịch sử cuộc trò chuyện</span>
        </div>
        <span className="rounded-full bg-[#EFECE4] px-2 py-0.5 text-[12px] font-semibold tabular-nums text-[#425449]">
          {sessions.length}
        </span>
      </div>

      {loading ? (
        <p className="py-4 text-center text-[13px] text-[#425449]">
          Đang tải lịch sử...
        </p>
      ) : sessions.length === 0 ? (
        <div className="rounded-xl bg-[#F7F5F0] px-3 py-4 text-center text-[13px] leading-relaxed text-[#425449]">
          Chưa có phiên tư vấn nào được lưu. Đặt câu hỏi đầu tiên để bắt đầu.
        </div>
      ) : (
        <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-0.5">
          {sessions.map((session) => {
            const active = session.id === activeSessionId;
            return (
              <li
                key={session.id}
                className={cn(
                  "group flex items-start gap-1 rounded-xl border transition-colors",
                  active
                    ? "border-[#1B4332]/25 bg-[#E6EFE9]"
                    : "border-transparent bg-[#F7F5F0]/80 hover:bg-[#EFECE4]",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectSession(session)}
                  aria-current={active ? "true" : undefined}
                  className="flex min-h-[48px] min-w-0 flex-1 items-start gap-2 px-2.5 py-2 text-left"
                >
                  <MessageSquare
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      active ? "text-[#1B4332]" : "text-[#425449]",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[#14281D]">
                      {session.title}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-[#425449]">
                      {session.memberNameSnapshot
                        ? `${session.memberNameSnapshot} · `
                        : ""}
                      {formatSessionTimeLabel(session.updatedAt, todayIso)}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteSession(session.id)}
                  aria-label={`Xóa cuộc trò chuyện ${session.title}`}
                  title="Xóa cuộc trò chuyện"
                  className="mt-1.5 mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#425449] transition-colors hover:bg-[#FDF2F2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
