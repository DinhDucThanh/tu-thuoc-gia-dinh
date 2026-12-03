"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageCircleHeart, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FamilyMember } from "@/types/medical";

interface QuickAskBarProps {
  member: FamilyMember;
}

const QUICK_PROMPTS = [
  "Lỡ quên uống thuốc buổi tối thì làm sao?",
  "Thuốc này có uống chung được với thuốc đang dùng không?",
];

/** Thanh hỏi nhanh Trợ lý Dược sĩ đặt gọn phía dưới trang chủ. */
export function QuickAskBar({ member }: QuickAskBarProps) {
  const router = useRouter();
  const [question, setQuestion] = React.useState("");

  const goToPharmacist = (text: string) => {
    const trimmed = text.trim();
    const params = new URLSearchParams({ member: member.id });
    if (trimmed) params.set("q", trimmed);
    router.push(`/family?${params.toString()}`);
  };

  return (
    <section className="rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-lg font-bold text-[#0F172A]">
        <MessageCircleHeart className="h-5 w-5 text-[#0F766E]" />
        <span>Hỏi nhanh Dược sĩ cho {member.shortName}</span>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim()) goToPharmacist(question);
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ví dụ: ${member.shortName} đang sốt, uống thuốc gì an toàn?`}
          aria-label="Hỏi nhanh Dược sĩ"
          className="flex-1"
        />
        <Button
          type="submit"
          disabled={!question.trim()}
          className="h-12 min-h-[48px] rounded-xl bg-[#0F766E] px-5 text-base font-bold text-white hover:bg-[#115E59]"
        >
          <Send className="h-4 w-4" />
          Hỏi Dược sĩ
        </Button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2.5">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => goToPharmacist(prompt)}
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-left text-base font-medium text-[#0F766E] transition-colors hover:border-[#0F766E] hover:bg-slate-50"
          >
            {prompt}
          </button>
        ))}
      </div>
    </section>
  );
}
