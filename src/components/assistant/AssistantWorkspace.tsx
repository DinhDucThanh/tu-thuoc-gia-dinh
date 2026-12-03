"use client";

import * as React from "react";
import { MessageSquarePlus, Send, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildSimulatedAssistantReply } from "@/lib/mock-data/assistant-reply";
import { FAMILY_MEMBERS } from "@/lib/mock-data/family-data";
import {
  INITIAL_CHAT_MESSAGES,
  SUGGESTED_QUESTIONS,
} from "@/lib/mock-data/knowledge-data";
import type { ChatMessage } from "@/types/medical";
import { ChatMessageBubble } from "./ChatMessageBubble";
import { MemberContextBar } from "./MemberContextBar";

function formatCurrentClock(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** Không gian làm việc chính của Trợ lý AI Dược phẩm (Màn hình /). */
export function AssistantWorkspace() {
  const [selectedMemberId, setSelectedMemberId] = React.useState(
    FAMILY_MEMBERS[0].id,
  );
  const [messages, setMessages] = React.useState<ChatMessage[]>(
    INITIAL_CHAT_MESSAGES,
  );
  const [inputValue, setInputValue] = React.useState("");
  const msgCounterRef = React.useRef(10);

  const selectedMember =
    FAMILY_MEMBERS.find((m) => m.id === selectedMemberId) ?? FAMILY_MEMBERS[0];

  const handleSendQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const seq = msgCounterRef.current + 1;
    msgCounterRef.current = seq;
    const timeLabel = formatCurrentClock();

    const userMsg: ChatMessage = {
      id: `msg-user-${seq}`,
      role: "user",
      content: trimmed,
      timestampLabel: timeLabel,
      memberName: selectedMember.name,
    };

    const aiMsg = buildSimulatedAssistantReply(
      trimmed,
      selectedMember,
      seq,
      timeLabel,
    );

    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInputValue("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Trợ lý AI Dược phẩm
            </h1>
            <Badge variant="teal">Hybrid RAG + 4 ML</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Hỏi đáp sử dụng thuốc an toàn theo từng thành viên, tự động sàng lọc dị ứng, bệnh nền và tương tác DDI.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-medium text-teal-800">
          <ShieldCheck className="h-4 w-4 text-teal-600" />
          <span>Chỉ trả lời từ kho drug_documents</span>
        </div>
      </div>

      <MemberContextBar
        members={FAMILY_MEMBERS}
        selectedId={selectedMemberId}
        onSelect={setSelectedMemberId}
      />

      <section className="rounded-2xl border border-teal-100 bg-white/80 p-4 shadow-xs">
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <MessageSquarePlus className="h-4 w-4 text-teal-600" />
          <span>Câu hỏi gợi ý nhanh cho {selectedMember.name}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => handleSendQuestion(question)}
              className="rounded-xl border border-teal-200/80 bg-teal-50/50 px-3 py-1.5 text-left text-xs font-medium text-teal-800 transition-colors hover:border-teal-400 hover:bg-teal-100/70"
            >
              {question}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        {messages.map((msg) => (
          <ChatMessageBubble key={msg.id} message={msg} />
        ))}
      </section>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSendQuestion(inputValue);
        }}
        className="sticky bottom-20 z-20 rounded-2xl border border-teal-200 bg-white p-3 shadow-md md:bottom-4"
      >
        <div className="flex items-center gap-2">
          <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 sm:flex">
            <Sparkles className="h-4 w-4" />
          </div>
          <Input
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            placeholder={`Hỏi trợ lý AI về thuốc cho ${selectedMember.name}...`}
            aria-label="Nhập câu hỏi dược phẩm"
            className="border-0 bg-slate-50 focus-visible:bg-white"
          />
          <Button
            type="submit"
            disabled={!inputValue.trim()}
            className="h-10 rounded-xl bg-teal-600 px-4 text-white hover:bg-teal-700"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Gửi câu hỏi</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
