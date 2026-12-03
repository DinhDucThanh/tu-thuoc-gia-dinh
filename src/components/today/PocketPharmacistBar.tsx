"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageCircleHeart, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import type { FamilyMember } from "@/types/medical";

interface PocketPharmacistBarProps {
  member: FamilyMember;
}

/** Khung hỏi nhanh Dược sĩ đặt gọn trong bố cục trang chủ. */
export function PocketPharmacistBar({ member }: PocketPharmacistBarProps) {
  const router = useRouter();
  const [question, setQuestion] = React.useState("");

  const quickChips = [
    `Nếu ${member.shortName} lỡ quên một cữ thuốc thì làm sao?`,
    `Thuốc đang uống có kỵ bệnh nền của ${member.shortName} không?`,
  ];

  const navigateWithQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const params = new URLSearchParams({ member: member.id, q: trimmed });
    router.push(`/family?${params.toString()}`);
  };

  return (
    <section className="surface-apothecary space-y-3 rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FBF0EA] text-[#C85A32]">
          <MessageCircleHeart className="h-4 w-4" />
        </div>
        <h2 className="font-serif text-[17px] font-semibold text-[#14281D]">
          Hỏi nhanh Dược sĩ cho {member.shortName}
        </h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickChips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => navigateWithQuestion(chip)}
            className="min-h-[36px] rounded-xl bg-[#EFECE4]/80 px-3 py-1.5 text-left text-[13px] font-medium text-[#14281D] transition-colors hover:bg-[#E3DDD2]"
          >
            {chip}
          </button>
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          navigateWithQuestion(question);
        }}
        className="flex flex-col gap-2.5 sm:flex-row"
      >
        <ApothecaryInput
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ví dụ: ${member.shortName} bị sốt uống thuốc gì an toàn?`}
          aria-label="Nhập câu hỏi hỏi nhanh Dược sĩ"
          className="flex-1"
        />
        <Button
          type="submit"
          disabled={!question.trim()}
          className="h-[42px] min-h-[42px] rounded-xl bg-[#C85A32] px-4 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#AE4924]"
        >
          <Send className="h-4 w-4" />
          Hỏi Dược sĩ
        </Button>
      </form>
    </section>
  );
}
