"use client";

import { AlertTriangle, Brain, HeartPulse, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { FamilyMember } from "@/types/medical";

interface MemberContextBarProps {
  members: FamilyMember[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Thanh chọn thành viên gia đình kèm thẻ dị ứng, bệnh nền và nhóm hành vi ML #3. */
export function MemberContextBar({
  members,
  selectedId,
  onSelect,
}: MemberContextBarProps) {
  const selected = members.find((m) => m.id === selectedId) ?? members[0];

  return (
    <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-700">
          <UserCheck className="h-4 w-4" />
          <span>Hồ sơ ngữ cảnh đang hỏi</span>
        </div>
        <Badge variant="teal" className="gap-1.5">
          <Brain className="h-3.5 w-3.5" />
          ML #3: {selected.cluster.label} ({selected.cluster.adherenceRate}%)
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2 pb-3.5">
        {members.map((member) => {
          const active = member.id === selected.id;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelect(member.id)}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-left text-xs transition-all",
                active
                  ? "border-teal-600 bg-teal-600 font-semibold text-white shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50/60",
              )}
            >
              <span>{member.name}</span>
              <span
                className={cn(
                  "ml-1.5 text-[11px]",
                  active ? "text-teal-100" : "text-slate-400",
                )}
              >
                ({member.relationship})
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-2.5 rounded-xl border border-teal-100/80 bg-teal-50/40 p-3 sm:grid-cols-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Dị ứng:
          </span>
          {selected.allergies.length > 0 ? (
            selected.allergies.map((allergy) => (
              <Badge key={allergy} variant="destructive">
                {allergy}
              </Badge>
            ))
          ) : (
            <Badge variant="success">Không ghi nhận dị ứng</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
            <HeartPulse className="h-3.5 w-3.5 text-teal-600" />
            Bệnh nền:
          </span>
          {selected.chronicConditions.map((condition) => (
            <Badge key={condition} variant="warning">
              {condition}
            </Badge>
          ))}
        </div>
      </div>
    </section>
  );
}
