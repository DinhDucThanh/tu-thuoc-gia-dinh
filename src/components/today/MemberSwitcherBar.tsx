"use client";

import { AlertTriangle, CheckCircle2, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FamilyMember } from "@/types/medical";

interface MemberSwitcherBarProps {
  members: FamilyMember[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Thanh nút to chuyển thành viên và khối cảnh báo dị ứng đỏ nổi bật. */
export function MemberSwitcherBar({
  members,
  selectedId,
  onSelect,
}: MemberSwitcherBarProps) {
  const selected = members.find((m) => m.id === selectedId) ?? members[0];

  return (
    <section className="space-y-3" aria-label="Chọn thành viên gia đình">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {members.map((member) => {
          const active = member.id === selected.id;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelect(member.id)}
              className={cn(
                "flex min-h-14 items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-3 text-left transition-colors",
                active
                  ? "border-[#0F766E] bg-[#0F766E] text-white shadow-xs"
                  : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F766E]",
              )}
            >
              <User
                className={cn(
                  "h-5 w-5 shrink-0",
                  active ? "text-white" : "text-[#0F766E]",
                )}
              />
              <div className="min-w-0">
                <div className="truncate text-base font-bold sm:text-lg">
                  {member.shortName}
                </div>
                <div
                  className={cn(
                    "truncate text-xs",
                    active ? "text-teal-50" : "text-slate-600",
                  )}
                >
                  {member.relationship}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selected.allergies.length > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3.5 text-[#991B1B]"
        >
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
          <div className="text-base sm:text-lg">
            <span className="font-extrabold">Cảnh báo dị ứng ({selected.shortName}): </span>
            <span className="font-bold">
              Tuyệt đối tránh {selected.allergies.join(", ")}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#CBD5E1] bg-white px-4 py-3 text-base text-[#0F172A]">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0F766E]" />
          <span>
            <strong>{selected.shortName}:</strong> Chưa ghi nhận dị ứng thuốc ·{" "}
            {selected.chronicConditions.join(", ")}
          </span>
        </div>
      )}
    </section>
  );
}
