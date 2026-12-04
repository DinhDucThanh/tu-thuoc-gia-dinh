"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarPlus, CheckCircle2, Printer, RotateCcw } from "lucide-react";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import { Button } from "@/components/ui/button";
import { DailyProgressRing } from "./DailyProgressRing";
import { DoseOrganizerTimeline } from "./DoseOrganizerTimeline";
import { DoseReminderController } from "./DoseReminderController";
import { NextDoseTicket } from "./NextDoseTicket";
import { PocketPharmacistBar } from "./PocketPharmacistBar";
import { ScheduleFormModal } from "./ScheduleFormModal";
import { TodayEmptyWelcome } from "./TodayEmptyWelcome";

/** Trang chủ Bố cục Bento kết nối lịch uống, nhắc giờ, bỏ qua cữ và nhật ký Supabase thật. */
export function TodayCareStage() {
  const {
    members, medicines, selectedMember, schedules, todayIso,
    loading, error, actionError, lastTaken,
    markDoseTaken, markDoseSkipped, undoLastTaken,
    saveFamilyMember, createSchedule, deleteSchedule,
  } = useFamilyCare();

  const [scheduleModalOpen, setScheduleModalOpen] = React.useState(false);
  const [memberModalOpen, setMemberModalOpen] = React.useState(false);
  const [busyDoseId, setBusyDoseId] = React.useState<string | null>(null);

  const handleDoseAction = async (doseId: string, fn: () => Promise<void>) => {
    setBusyDoseId(doseId);
    try {
      await fn();
    } finally {
      setBusyDoseId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 w-72 animate-pulse rounded-2xl bg-[#EFECE4]" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-[24px] bg-[#EFECE4] lg:col-span-7" />
          <div className="h-72 animate-pulse rounded-[22px] bg-[#EFECE4] lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!selectedMember) {
    return (
      <TodayEmptyWelcome
        error={error}
        todayIso={todayIso}
        open={memberModalOpen}
        onOpen={() => setMemberModalOpen(true)}
        onClose={() => setMemberModalOpen(false)}
        onSaveMember={async (draft) => saveFamilyMember(draft)}
      />
    );
  }

  const memberDoses = schedules.filter((item) => item.memberId === selectedMember.id);
  const nextPendingDose = memberDoses.find((item) => item.status === "pending");
  const takenCount = memberDoses.filter((item) => item.status === "taken").length;
  const nextMedForm = medicines.find((m) => m.id === nextPendingDose?.medicineId)?.dosageForm;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-[24px] font-semibold tracking-tight text-[#14281D] sm:text-[26px]">
            Chăm sóc hôm nay cho {selectedMember.shortName}
          </h1>
          <p className="mt-0.5 text-[14px] text-[#425449] sm:text-[15px]">
            {selectedMember.name}
            {selectedMember.age > 0 ? ` (${selectedMember.age} tuổi)` : ""}
            {selectedMember.chronicConditions.length > 0
              ? ` — Đang theo dõi ${selectedMember.chronicConditions.join(", ")}.`
              : "."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/print-summary?member=${encodeURIComponent(selectedMember.id)}`}
            className="inline-flex h-10 min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E3DDD2] bg-[#FFFDF9] px-3.5 text-[14px] font-bold text-[#14281D] hover:bg-[#EFECE4]"
          >
            <Printer className="h-4 w-4 text-[#1B4332]" />
            In phiếu khám
          </Link>
          <Button
            type="button"
            onClick={() => setScheduleModalOpen(true)}
            className="h-10 min-h-[42px] rounded-xl bg-[#C85A32] px-4 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#AE4924]"
          >
            <CalendarPlus className="h-4 w-4" />
            Tạo lịch uống
          </Button>
        </div>
      </div>

      <DoseReminderController
        member={selectedMember}
        doses={memberDoses}
        onMarkTaken={(id) => void handleDoseAction(id, () => markDoseTaken(id))}
      />

      {error || actionError ? (
        <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-4 py-2.5 text-[14px] font-medium text-[#8A1515]">
          {error ?? actionError}
        </div>
      ) : null}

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
            onClick={() => void undoLastTaken()}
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
            medicineForm={nextMedForm}
            busy={Boolean(nextPendingDose && busyDoseId === nextPendingDose.id)}
            onMarkTaken={(id) => void handleDoseAction(id, () => markDoseTaken(id))}
            onMarkSkipped={(id, st) => void handleDoseAction(id, () => markDoseSkipped(id, st))}
            onOpenCreateSchedule={() => setScheduleModalOpen(true)}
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
            busyDoseId={busyDoseId}
            onMarkTaken={(id) => void handleDoseAction(id, () => markDoseTaken(id))}
            onMarkSkipped={(id, st) => void handleDoseAction(id, () => markDoseSkipped(id, st))}
            onDeleteSchedule={(dbId) => void deleteSchedule(dbId)}
          />
        </div>
      </div>

      <ScheduleFormModal
        key={`${selectedMember.id}-${scheduleModalOpen ? "open" : "closed"}`}
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        members={members}
        medicines={medicines}
        defaultMemberId={selectedMember.id}
        onSave={createSchedule}
      />
    </div>
  );
}
