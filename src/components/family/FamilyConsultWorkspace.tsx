"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildSimulatedAssistantReply } from "@/lib/mock-data/assistant-reply";
import { FAMILY_MEMBERS } from "@/lib/mock-data/family-data";
import { INITIAL_CHAT_MESSAGES } from "@/lib/mock-data/knowledge-data";
import type { ChatMessage } from "@/types/medical";
import { MemberHealthList } from "./MemberHealthList";
import { PharmacistControlsBar } from "./PharmacistControlsBar";
import { PharmacistMessageBubble } from "./PharmacistMessageBubble";

function buildInitialConversation(
  memberId: string,
  initialQuery: string,
): ChatMessage[] {
  if (!initialQuery.trim()) return INITIAL_CHAT_MESSAGES;
  const member =
    FAMILY_MEMBERS.find((m) => m.id === memberId) ?? FAMILY_MEMBERS[0];
  const userMsg: ChatMessage = {
    id: "msg-url-user",
    role: "user",
    content: initialQuery.trim(),
    timestampLabel: "Vừa xong",
    memberName: member.name,
  };
  const aiMsg = buildSimulatedAssistantReply(
    initialQuery.trim(),
    member,
    99,
    "Vừa xong",
  );
  return [...INITIAL_CHAT_MESSAGES, userMsg, aiMsg];
}

function ConsultSession({
  initialMemberId,
  initialQuery,
}: {
  initialMemberId: string;
  initialQuery: string;
}) {
  const [selectedMemberId, setSelectedMemberId] = React.useState(initialMemberId);
  const [messages, setMessages] = React.useState<ChatMessage[]>(() =>
    buildInitialConversation(initialMemberId, initialQuery),
  );
  const [inputValue, setInputValue] = React.useState("");
  const msgCounterRef = React.useRef(200);

  const selectedMember =
    FAMILY_MEMBERS.find((m) => m.id === selectedMemberId) ?? FAMILY_MEMBERS[0];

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
      memberName: selectedMember.name,
    };
    const aiMsg = buildSimulatedAssistantReply(trimmed, selectedMember, seq, clock);
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInputValue("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight text-[#0F172A] sm:text-[30px]">
          Hỏi Dược sĩ AI &amp; Hồ sơ sức khỏe
        </h1>
        <p className="mt-1 text-base text-slate-700 sm:text-lg">
          Hỏi cách dùng thuốc an toàn theo dị ứng và bệnh nền của từng thành viên.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <PharmacistControlsBar
            members={FAMILY_MEMBERS}
            selectedMember={selectedMember}
            onSelectMember={setSelectedMemberId}
            onPickQuestion={handleSendQuestion}
          />

          <div className="space-y-4">
            {messages.map((msg) => (
              <PharmacistMessageBubble key={msg.id} message={msg} />
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSendQuestion(inputValue);
            }}
            className="sticky bottom-20 z-20 rounded-2xl border-2 border-[#0F766E] bg-white p-3 shadow-md md:bottom-4"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={`Nhập câu hỏi cho ${selectedMember.shortName}...`}
                aria-label="Nhập câu hỏi gửi Dược sĩ AI"
                className="h-12 flex-1 text-base"
              />
              <Button
                type="submit"
                disabled={!inputValue.trim()}
                className="h-12 rounded-xl bg-[#0F766E] px-6 text-base font-bold text-white hover:bg-[#115E59]"
              >
                <Send className="h-5 w-5" />
                Gửi câu hỏi
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-4">
          <MemberHealthList
            members={FAMILY_MEMBERS}
            selectedId={selectedMember.id}
            onSelect={setSelectedMemberId}
          />
        </div>
      </div>
    </div>
  );
}

/** Màn hình Hỏi Dược sĩ AI & Hồ sơ sức khỏe gia đình (/family). */
export function FamilyConsultWorkspace() {
  const searchParams = useSearchParams();
  const paramMember = searchParams.get("member");
  const paramQuery = searchParams.get("q") ?? "";
  const validMemberId = FAMILY_MEMBERS.some((m) => m.id === paramMember)
    ? (paramMember as string)
    : FAMILY_MEMBERS[0].id;

  return (
    <ConsultSession
      key={`${validMemberId}::${paramQuery}`}
      initialMemberId={validMemberId}
      initialQuery={paramQuery}
    />
  );
}
