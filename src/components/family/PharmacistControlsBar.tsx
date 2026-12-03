import { AlertTriangle, CheckCircle2, MessageSquarePlus } from "lucide-react";
import { SUGGESTED_QUESTIONS } from "@/lib/mock-data/knowledge-data";
import { cn } from "@/lib/utils";
import type { FamilyMember } from "@/types/medical";

interface PharmacistControlsBarProps {
  members: FamilyMember[];
  selectedMember: FamilyMember;
  onSelectMember: (id: string) => void;
  onPickQuestion: (question: string) => void;
}

/** Thanh chọn thành viên (≥ 44px), cảnh báo dị ứng đỏ và câu hỏi gợi ý. */
export function PharmacistControlsBar({
  members,
  selectedMember,
  onSelectMember,
  onPickQuestion,
}: PharmacistControlsBarProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
        <p className="text-base font-bold text-[#0F172A]">
          Đang hỏi thuốc cho:
        </p>
        <div className="flex flex-wrap gap-2.5">
          {members.map((member) => {
            const active = member.id === selectedMember.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectMember(member.id)}
                className={cn(
                  "min-h-[44px] rounded-xl border px-4 py-2 text-base font-semibold transition-colors",
                  active
                    ? "border-[#0F766E] bg-[#0F766E] text-white"
                    : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F766E]",
                )}
              >
                {member.shortName}
              </button>
            );
          })}
        </div>

        {selectedMember.allergies.length > 0 ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/30 border-l-4 border-l-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-base text-[#991B1B]"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
            <span>
              <strong>Dị ứng ({selectedMember.shortName}):</strong> Tránh{" "}
              {selectedMember.allergies.join(", ")}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 border-t border-slate-200 pt-3 text-base text-[#334155]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0F766E]" />
            <span>
              {selectedMember.shortName} chưa ghi nhận dị ứng ·{" "}
              {selectedMember.chronicConditions.join(", ")}
            </span>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-base font-bold text-[#0F172A]">
          <MessageSquarePlus className="h-5 w-5 text-[#0F766E]" />
          <span>Câu hỏi gợi ý nhanh</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onPickQuestion(q)}
              className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white p-3.5 text-left text-base font-medium text-[#0F766E] transition-colors hover:border-[#0F766E] hover:bg-slate-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
