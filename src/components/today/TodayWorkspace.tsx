"use client";

import * as React from "react";
import { CalendarCheck2, CheckCircle2 } from "lucide-react";
import { FAMILY_MEMBERS, INITIAL_SCHEDULES } from "@/lib/mock-data/family-data";
import type { MedicationSchedule } from "@/types/medical";
import { MemberSwitcherBar } from "./MemberSwitcherBar";
import { NextDoseHeroCard } from "./NextDoseHeroCard";
import { QuickAskBar } from "./QuickAskBar";
import { TodayDoseList } from "./TodayDoseList";

/** Màn hình trang chủ "Hôm nay uống gì?" tối ưu thao tác một chạm. */
export function TodayWorkspace() {
  const [selectedMemberId, setSelectedMemberId] = React.useState(
    FAMILY_MEMBERS[0].id,
  );
  const [schedules, setSchedules] =
    React.useState<MedicationSchedule[]>(INITIAL_SCHEDULES);
  const [confirmationNote, setConfirmationNote] = React.useState<string | null>(
    null,
  );

  const selectedMember =
    FAMILY_MEMBERS.find((m) => m.id === selectedMemberId) ?? FAMILY_MEMBERS[0];

  const memberDoses = schedules.filter(
    (s) => s.memberId === selectedMember.id,
  );
  const nextPendingDose = memberDoses.find((s) => s.status === "pending");
  const takenCount = memberDoses.filter((s) => s.status === "taken").length;

  const handleMarkTaken = (scheduleId: string) => {
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes(),
    ).padStart(2, "0")}`;

    const target = schedules.find((s) => s.id === scheduleId);
    if (!target || target.status === "taken") return;

    const updatedStock = Math.max(0, target.stockRemaining - target.dosageAmount);

    setSchedules((prev) =>
      prev.map((item) => {
        if (item.id === scheduleId) {
          return {
            ...item,
            status: "taken",
            takenAtLabel: clock,
            stockRemaining: updatedStock,
          };
        }
        if (item.medicineId === target.medicineId) {
          return {
            ...item,
            stockRemaining: Math.max(0, item.stockRemaining - target.dosageAmount),
          };
        }
        return item;
      }),
    );

    setConfirmationNote(
      `Đã ghi nhận ${selectedMember.shortName} uống ${target.dosageText} ${target.medicineName} lúc ${clock}. Trong tủ còn ${updatedStock} ${target.unit}.`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight text-[#0F172A] sm:text-[30px]">
            Hôm nay uống gì?
          </h1>
          <p className="mt-1 text-base text-slate-700 sm:text-lg">
            Chọn tên thành viên và bấm nút xanh khi đã uống thuốc xong.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-base font-bold text-[#0F766E]">
          <CalendarCheck2 className="h-5 w-5" />
          <span>
            Đã uống hôm nay: {takenCount}/{memberDoses.length} cữ
          </span>
        </div>
      </div>

      <MemberSwitcherBar
        members={FAMILY_MEMBERS}
        selectedId={selectedMemberId}
        onSelect={(id) => {
          setSelectedMemberId(id);
          setConfirmationNote(null);
        }}
      />

      {confirmationNote ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50 px-4 py-3.5 text-base font-bold text-emerald-900"
        >
          <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700" />
          <span>{confirmationNote}</span>
        </div>
      ) : null}

      <NextDoseHeroCard
        member={selectedMember}
        nextDose={nextPendingDose}
        onMarkTaken={handleMarkTaken}
      />

      <TodayDoseList
        doses={memberDoses}
        nextDoseId={nextPendingDose?.id}
        onMarkTaken={handleMarkTaken}
      />

      <QuickAskBar member={selectedMember} />
    </div>
  );
}
