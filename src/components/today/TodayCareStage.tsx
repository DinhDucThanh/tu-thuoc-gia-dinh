"use client";

import { CheckCircle2, RotateCcw } from "lucide-react";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import { DailyProgressRing } from "./DailyProgressRing";
import { DoseOrganizerTimeline } from "./DoseOrganizerTimeline";
import { NextDoseTicket } from "./NextDoseTicket";
import { PocketPharmacistBar } from "./PocketPharmacistBar";

/** Trang chủ Bố cục Bento bất đối xứng: dồn trọng tâm vào Tấm vé cữ thuốc tiếp theo. */
export function TodayCareStage() {
  const {
    selectedMember,
    schedules,
    lastTaken,
    markDoseTaken,
    undoLastTaken,
  } = useFamilyCare();

  const memberDoses = schedules.filter(
    (item) => item.memberId === selectedMember.id,
  );
  const nextPendingDose = memberDoses.find((item) => item.status === "pending");
  const takenCount = memberDoses.filter(
    (item) => item.status === "taken",
  ).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-[24px] font-semibold tracking-tight text-[#14281D] sm:text-[26px]">
          Chăm sóc hôm nay cho {selectedMember.shortName}
        </h1>
        <p className="mt-0.5 text-[14px] text-[#425449] sm:text-[15px]">
          {selectedMember.name} ({selectedMember.age} tuổi) — Đang theo dõi{" "}
          {selectedMember.chronicConditions.join(", ")}.
        </p>
      </div>

      {lastTaken ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-l-4 border-l-[#1B4332] bg-[#E6EFE9] px-4 py-2.5 text-[14px] text-[#14281D]"
        >
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B4332]" />
            {lastTaken.message}
          </span>
          <button
            type="button"
            onClick={undoLastTaken}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#FFFDF9] px-3 text-[13px] font-bold text-[#1B4332] shadow-xs transition-colors hover:bg-[#EFECE4]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Hoàn tác
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-7">
          <NextDoseTicket
            member={selectedMember}
            nextDose={nextPendingDose}
            onMarkTaken={markDoseTaken}
          />
          <PocketPharmacistBar member={selectedMember} />
        </div>

        <div className="space-y-4 lg:col-span-5">
          <DailyProgressRing
            member={selectedMember}
            takenCount={takenCount}
            totalCount={memberDoses.length}
          />
          <DoseOrganizerTimeline
            doses={memberDoses}
            nextDoseId={nextPendingDose?.id}
            onMarkTaken={markDoseTaken}
          />
        </div>
      </div>
    </div>
  );
}
