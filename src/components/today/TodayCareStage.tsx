"use client";

import * as React from "react";
import { CalendarPlus, CheckCircle2, RotateCcw, UserPlus } from "lucide-react";
import { MemberFormModal } from "@/components/consult/MemberFormModal";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import { Button } from "@/components/ui/button";
import { DailyProgressRing } from "./DailyProgressRing";
import { DoseOrganizerTimeline } from "./DoseOrganizerTimeline";
import { NextDoseTicket } from "./NextDoseTicket";
import { PocketPharmacistBar } from "./PocketPharmacistBar";
import { ScheduleFormModal } from "./ScheduleFormModal";

/** Trang chủ Bố cục Bento kết nối lịch uống, tồn kho và nhật ký Supabase thật. */
export function TodayCareStage() {
  const {
    members,
    medicines,
    selectedMember,
    schedules,
    loading,
    error,
    actionError,
    lastTaken,
    markDoseTaken,
    undoLastTaken,
    saveFamilyMember,
    createSchedule,
    deleteSchedule,
  } = useFamilyCare();

  const [scheduleModalOpen, setScheduleModalOpen] = React.useState(false);
  const [memberModalOpen, setMemberModalOpen] = React.useState(false);
  const [busyDoseId, setBusyDoseId] = React.useState<string | null>(null);

  const handleMarkDose = async (doseId: string) => {
    setBusyDoseId(doseId);
    try {
      await markDoseTaken(doseId);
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
      <div className="surface-ticket space-y-4 rounded-[24px] p-6 sm:p-8">
        {error ? (
          <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-4 py-3 text-[14px] text-[#8A1515]">
            {error}
          </div>
        ) : null}
        <h1 className="font-serif text-[26px] font-semibold text-[#14281D]">
          Chào mừng gia đình đến với Tủ Thuốc Gia Đình
        </h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-[#425449]">
          Hãy tạo hồ sơ thành viên đầu tiên (Ông, Bà, Bố, Mẹ hoặc Bé) kèm dị ứng và bệnh nền để bắt đầu lên lịch nhắc uống thuốc mỗi ngày.
        </p>
        <Button
          type="button"
          onClick={() => setMemberModalOpen(true)}
          className="min-h-[46px] rounded-xl bg-[#1B4332] px-5 text-[15px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
        >
          <UserPlus className="h-4 w-4" />
          Thêm thành viên đầu tiên
        </Button>

        <MemberFormModal
          open={memberModalOpen}
          onClose={() => setMemberModalOpen(false)}
          onSave={async (draft) => {
            await saveFamilyMember(draft);
          }}
        />
      </div>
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

        <Button
          type="button"
          onClick={() => setScheduleModalOpen(true)}
          className="h-10 min-h-[42px] rounded-xl bg-[#C85A32] px-4 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#AE4924]"
        >
          <CalendarPlus className="h-4 w-4" />
          Tạo lịch uống
        </Button>
      </div>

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
            onMarkTaken={(id) => void handleMarkDose(id)}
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
            onMarkTaken={(id) => void handleMarkDose(id)}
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
