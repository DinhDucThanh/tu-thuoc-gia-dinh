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

/** Thanh hỏi nhanh Trợ lý Dược sĩ chuyển thẳng sang màn hình tư vấn. */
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
    <section className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-5 shadow-xs">
      <div className="mb-3 flex items-center gap-2 text-lg font-bold text-[#0F172A]">
        <MessageCircleHeart className="h-6 w-6 text-[#0F766E]" />
        <span>Hỏi nhanh Dược sĩ cho {member.shortName}</span>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim()) goToPharmacist(question);
        }}
        className="flex flex-col gap-2.5 sm:flex-row"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ví dụ: ${member.shortName} đang sốt, uống thuốc gì an toàn?`}
          aria-label="Hỏi nhanh Dược sĩ"
          className="h-12 flex-1 text-base"
        />
        <Button
          type="submit"
          disabled={!question.trim()}
          className="h-12 rounded-xl bg-[#0F766E] px-6 text-base font-bold text-white hover:bg-[#115E59]"
        >
          <Send className="h-4 w-4" />
          Hỏi Dược sĩ
        </Button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => goToPharmacist(prompt)}
            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-left text-sm font-semibold text-[#0F766E] transition-colors hover:border-[#0F766E] hover:bg-teal-50"
          >
            {prompt}
          </button>
        ))}
      </div>
    </section>
  );
}
