"use client";

import * as React from "react";
import { History, Plus, Send } from "lucide-react";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatSession, FamilyMember, Medicine } from "@/types/medical";
import { ChatHistorySidebar } from "./ChatHistorySidebar";
import { ConsultEmptyState } from "./ConsultEmptyState";
import { EditorialChatBubble } from "./EditorialChatBubble";
import { FamilyHealthLedger } from "./FamilyHealthLedger";
import { useChatSessions } from "./useChatSessions";

interface ConsultThreadProps {
  userId: string | null;
  accountName: string;
  todayIso: string;
  member: FamilyMember | null;
  allMembers: FamilyMember[];
  medicines: Medicine[];
  initialQuery: string;
  hasUrlMember: boolean;
  onSelectMember: (id: string) => void;
  onOpenAddMember: () => void;
  onOpenEditMember: (m: FamilyMember) => void;
}

/** Không gian tư vấn Dược sĩ đa phiên kèm lịch sử trò chuyện và hồ sơ gia đình. */
export function ConsultThread({
  userId, accountName, todayIso, member, allMembers, medicines,
  initialQuery, hasUrlMember, onSelectMember, onOpenAddMember, onOpenEditMember,
}: ConsultThreadProps) {
  const [inputValue, setInputValue] = React.useState("");
  const [mobileHistoryOpen, setMobileHistoryOpen] = React.useState(false);

  const {
    sessions, activeSession, activeSessionId, activeMessages,
    loadingSessions, sending, chatError,
    startNewChat, selectSession, deleteSession, sendQuestion,
  } = useChatSessions({
    userId, member, allMembers, medicines, initialQuery, hasUrlMember, onSelectMember,
  });

  const handleSend = async (rawText: string) => {
    if (!rawText.trim() || sending) return;
    setInputValue("");
    await sendQuestion(rawText);
  };

  const handleSelectMemberFromLedger = (memberId: string) => {
    onSelectMember(memberId);
    if (activeSession?.familyMemberId && activeSession.familyMemberId !== memberId) {
      startNewChat();
    }
  };

  const renderHistory = (closeDrawer?: () => void) => (
    <ChatHistorySidebar
      sessions={sessions}
      activeSessionId={activeSessionId}
      todayIso={todayIso}
      loading={loadingSessions}
      onNewChat={() => {
        startNewChat();
        closeDrawer?.();
      }}
      onSelectSession={(s: ChatSession) => {
        selectSession(s);
        closeDrawer?.();
      }}
      onDeleteSession={(id) => void deleteSession(id)}
    />
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-[24px] font-semibold tracking-tight text-[#14281D] sm:text-[26px]">
            Hỏi Dược sĩ &amp; Sức khỏe gia đình
          </h1>
          <p className="mt-0.5 text-[14px] text-[#425449] sm:text-[15px]">
            {member ? (
              <>
                Tra cứu cách uống thuốc an toàn theo hồ sơ của{" "}
                <strong className="text-[#14281D]">{member.name}</strong>.
              </>
            ) : (
              "Tra cứu cách dùng thuốc an toàn cho cả gia đình."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileHistoryOpen((prev) => !prev)}
            className="min-h-[40px] rounded-xl px-3 text-[13px] font-semibold text-[#14281D]"
          >
            <History className="h-4 w-4 text-[#C85A32]" />
            <span>Lịch sử ({sessions.length})</span>
          </Button>
          <Button
            type="button"
            onClick={startNewChat}
            className="min-h-[40px] rounded-xl bg-[#1B4332] px-3 text-[13px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
          >
            <Plus className="h-4 w-4" />
            <span>Cuộc trò chuyện mới</span>
          </Button>
        </div>
      </div>

      {mobileHistoryOpen ? <div className="lg:hidden">{renderHistory(() => setMobileHistoryOpen(false))}</div> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="hidden lg:col-span-3 lg:block">{renderHistory()}</div>

        <div className="space-y-4 lg:col-span-6">
          {chatError ? (
            <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-4 py-2.5 text-[14px] font-medium text-[#8A1515]">
              {chatError}
            </div>
          ) : null}

          {activeMessages.length === 0 ? (
            <ConsultEmptyState
              accountName={accountName}
              member={member}
              medicines={medicines}
              onSelectQuestion={(q) => void handleSend(q)}
            />
          ) : (
            <div className="space-y-4">
              {activeMessages.map((msg) => (
                <EditorialChatBubble key={msg.id} message={msg} />
              ))}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend(inputValue);
            }}
            className={cn(
              "rounded-[18px] bg-[#FFFDF9] p-2.5 shadow-[0_12px_28px_-12px_rgba(20,40,29,0.2)] ring-1 ring-[#14281D]/[0.07]",
              activeMessages.length > 0 && "sticky bottom-20 z-20 lg:bottom-4",
            )}
          >
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <ApothecaryInput
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={
                  member
                    ? `Nhập câu hỏi cho ${member.shortName}...`
                    : "Nhập câu hỏi về thuốc cho gia đình..."
                }
                aria-label="Nhập câu hỏi gửi Dược sĩ"
                className="flex-1"
              />
              <Button
                type="submit"
                disabled={!inputValue.trim() || sending}
                className="h-[42px] min-h-[42px] rounded-xl bg-[#1B4332] px-4 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
              >
                <Send className="h-4 w-4" />
                <span>{sending ? "Đang gửi..." : "Gửi câu hỏi"}</span>
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-3">
          <FamilyHealthLedger
            members={allMembers}
            selectedId={member?.id ?? ""}
            onSelect={handleSelectMemberFromLedger}
            onAddMember={onOpenAddMember}
            onEditMember={onOpenEditMember}
          />
        </div>
      </div>
    </div>
  );
}
