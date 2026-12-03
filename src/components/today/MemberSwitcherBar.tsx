"use client";

import { AlertTriangle, CheckCircle2, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FamilyMember } from "@/types/medical";

interface MemberSwitcherBarProps {
  members: FamilyMember[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Thanh chọn thành viên vùng chạm ≥ 48px kèm cảnh báo dị ứng đỏ dễ thấy. */
export function MemberSwitcherBar({
  members,
  selectedId,
  onSelect,
}: MemberSwitcherBarProps) {
  const selected = members.find((m) => m.id === selectedId) ?? members[0];

  return (
    <section className="space-y-4" aria-label="Chọn thành viên gia đình">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {members.map((member) => {
          const active = member.id === selected.id;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelect(member.id)}
              className={cn(
                "flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-base font-bold shadow-sm transition-colors",
                active
                  ? "border-[#0F766E] bg-[#0F766E] text-white"
                  : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F766E]",
              )}
            >
              <User
                className={cn(
                  "h-5 w-5 shrink-0",
                  active ? "text-white" : "text-[#0F766E]",
                )}
              />
              <span className="truncate">{member.shortName}</span>
            </button>
          );
        })}
      </div>

      {selected.allergies.length > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[#DC2626]/30 border-l-4 border-l-[#DC2626] bg-[#FEF2F2] px-4 py-3.5 text-base text-[#991B1B]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
          <div>
            <span className="font-bold">Cảnh báo dị ứng ({selected.shortName}): </span>
            <span className="font-semibold">
              Tuyệt đối tránh {selected.allergies.join(", ")}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-base text-[#0F172A] shadow-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0F766E]" />
          <span>
            <strong>{selected.shortName}:</strong> Chưa ghi nhận dị ứng ·{" "}
            {selected.chronicConditions.join(", ")}
          </span>
        </div>
      )}
    </section>
  );
}
