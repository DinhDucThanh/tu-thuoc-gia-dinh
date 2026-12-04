"use client";

import { MessageCircleHeart, Sparkles } from "lucide-react";
import { buildDynamicSuggestedQuestions } from "@/lib/consult/pharmacist-helpers";
import type { FamilyMember, Medicine } from "@/types/medical";

interface ConsultEmptyStateProps {
  accountName: string;
  member: FamilyMember | null;
  medicines: Medicine[];
  onSelectQuestion: (question: string) => void;
}

/** Màn hình chào trống gọn gàng khi phiên tư vấn hiện tại chưa có tin nhắn nào. */
export function ConsultEmptyState({
  accountName,
  member,
  medicines,
  onSelectQuestion,
}: ConsultEmptyStateProps) {
  const suggestions = buildDynamicSuggestedQuestions(member, medicines);

  const subtitle = member
    ? `Sẵn sàng đối chiếu theo hồ sơ của ${member.shortName}${
        medicines.length > 0
          ? ` cùng ${medicines.length} loại thuốc đang có trong tủ.`
          : "."
      }`
    : medicines.length > 0
      ? `Đang kết nối với ${medicines.length} loại thuốc trong tủ nhà bạn. Có thể chọn hoặc thêm thành viên ở cột bên phải để tư vấn sát hơn.`
      : "Đặt câu hỏi về cách dùng thuốc an toàn, hoặc thêm thành viên và thuốc vào tủ để Dược sĩ đối chiếu riêng cho gia đình.";

  return (
    <section className="surface-apothecary flex flex-col items-center rounded-[24px] px-5 py-8 text-center sm:px-8 sm:py-10">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6EFE9] text-[#1B4332]">
        <MessageCircleHeart className="h-6 w-6" />
      </div>

      <h2 className="font-serif text-[21px] font-semibold leading-snug text-[#14281D] sm:text-[23px]">
        {member
          ? `Xin chào ${accountName}, bạn muốn hỏi gì cho ${member.name}?`
          : `Xin chào ${accountName}, Trợ lý Dược sĩ sẵn sàng hỗ trợ`}
      </h2>

      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#425449]">
        {subtitle}
      </p>

      <div className="mt-6 w-full max-w-2xl text-left">
        <div className="mb-2.5 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-[#425449]">
          <Sparkles className="h-3.5 w-3.5 text-[#C85A32]" />
          <span>Gợi ý câu hỏi dành riêng cho bạn</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {suggestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => onSelectQuestion(question)}
              className="min-h-[54px] rounded-xl border border-[#E3DDD2] bg-[#F7F5F0] px-4 py-3 text-left text-[14px] font-medium leading-snug text-[#14281D] transition-colors hover:border-[#1B4332]/30 hover:bg-[#EFECE4]"
            >
              {question}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
