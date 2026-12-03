"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { MessageSquarePlus, Send } from "lucide-react";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { buildSimulatedAssistantReply } from "@/lib/mock-data/assistant-reply";
import { FAMILY_MEMBERS } from "@/lib/mock-data/family-data";
import {
  INITIAL_CHAT_MESSAGES,
  SUGGESTED_QUESTIONS,
} from "@/lib/mock-data/knowledge-data";
import type { ChatMessage, FamilyMember } from "@/types/medical";
import { EditorialChatBubble } from "./EditorialChatBubble";
import { FamilyHealthLedger } from "./FamilyHealthLedger";

function buildInitialMessages(
  member: FamilyMember,
  initialQuery: string,
): ChatMessage[] {
  if (!initialQuery.trim()) return INITIAL_CHAT_MESSAGES;
  const trimmed = initialQuery.trim();
  const userMsg: ChatMessage = {
    id: "msg-url-user",
    role: "user",
    content: trimmed,
    timestampLabel: "Vừa xong",
    memberName: member.name,
  };
  const aiMsg = buildSimulatedAssistantReply(trimmed, member, 99, "Vừa xong");
  return [...INITIAL_CHAT_MESSAGES, userMsg, aiMsg];
}

function ConsultThread({
  member,
  allMembers,
  initialQuery,
  onSelectMember,
}: {
  member: FamilyMember;
  allMembers: FamilyMember[];
  initialQuery: string;
  onSelectMember: (id: string) => void;
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>(() =>
    buildInitialMessages(member, initialQuery),
  );
  const [inputValue, setInputValue] = React.useState("");
  const msgCounterRef = React.useRef(200);

  const handleSendQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes(),
    ).padStart(2, "0")}`;
    const seq = msgCounterRef.current + 1;
    msgCounterRef.current = seq;

    const userMsg: ChatMessage = {
      id: `msg-user-${seq}`,
      role: "user",
      content: trimmed,
      timestampLabel: clock,
      memberName: member.name,
    };
    const aiMsg = buildSimulatedAssistantReply(trimmed, member, seq, clock);
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInputValue("");
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-[24px] font-semibold tracking-tight text-[#14281D] sm:text-[26px]">
          Hỏi Dược sĩ &amp; Sức khỏe gia đình
        </h1>
        <p className="mt-0.5 text-[14px] text-[#425449] sm:text-[15px]">
          Tra cứu cách uống thuốc an toàn dựa theo dị ứng và bệnh nền của{" "}
          <strong className="text-[#14281D]">{member.name}</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-8">
          <section className="surface-apothecary rounded-[20px] p-4">
            <div className="mb-2.5 flex items-center gap-2 font-serif text-[16px] font-semibold text-[#14281D]">
              <MessageSquarePlus className="h-4 w-4 text-[#C85A32]" />
              <span>Câu hỏi gia đình hay hỏi</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSendQuestion(q)}
                  className="min-h-[44px] rounded-xl bg-[#F7F5F0] p-3 text-left text-[13px] font-medium leading-snug text-[#14281D] transition-colors hover:bg-[#EFECE4]"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>

          <div className="space-y-4">
            {messages.map((msg) => (
              <EditorialChatBubble key={msg.id} message={msg} />
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSendQuestion(inputValue);
            }}
            className="sticky bottom-20 z-20 rounded-[18px] bg-[#FFFDF9] p-2.5 shadow-[0_12px_28px_-12px_rgba(20,40,29,0.2)] ring-1 ring-[#14281D]/[0.07] lg:bottom-4"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <ApothecaryInput
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={`Nhập câu hỏi cho ${member.shortName}...`}
                aria-label="Nhập câu hỏi gửi Dược sĩ"
                className="flex-1"
              />
              <Button
                type="submit"
                disabled={!inputValue.trim()}
                className="h-[42px] min-h-[42px] rounded-xl bg-[#1B4332] px-4 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
              >
                <Send className="h-4 w-4" />
                Gửi câu hỏi
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-4">
          <FamilyHealthLedger
            members={allMembers}
            selectedId={member.id}
            onSelect={onSelectMember}
          />
        </div>
      </div>
    </div>
  );
}

/** Màn hình Hỏi Dược sĩ & Sức khỏe gia đình (/family) mang phong cách biên tập ấm áp. */
export function ConsultStudioView() {
  const searchParams = useSearchParams();
  const paramMember = searchParams.get("member");
  const paramQuery = searchParams.get("q") ?? "";
  const {
    members,
    selectedMember,
    hasSelectedManually,
    setSelectedMemberId,
  } = useFamilyCare();

  const urlMember = FAMILY_MEMBERS.find((m) => m.id === paramMember);
  const effectiveMember =
    !hasSelectedManually && urlMember ? urlMember : selectedMember;

  return (
    <ConsultThread
      key={paramQuery}
      member={effectiveMember}
      allMembers={members}
      initialQuery={paramQuery}
      onSelectMember={setSelectedMemberId}
    />
  );
}
