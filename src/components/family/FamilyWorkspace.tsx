"use client";

import * as React from "react";
import { CalendarCheck2, CheckCircle2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FAMILY_MEMBERS, INITIAL_SCHEDULES } from "@/lib/mock-data/family-data";
import { cn } from "@/lib/utils";
import type { MedicationSchedule } from "@/types/medical";
import { FamilyMemberCard } from "./FamilyMemberCard";
import { ScheduleDoseCard } from "./ScheduleDoseCard";

type ScheduleTab = "all" | "pending" | "taken";

/** Màn hình Hồ sơ gia đình & Lịch uống thuốc (/family). */
export function FamilyWorkspace() {
  const [selectedMemberId, setSelectedMemberId] = React.useState<string>("all");
  const [statusTab, setStatusTab] = React.useState<ScheduleTab>("all");
  const [schedules, setSchedules] =
    React.useState<MedicationSchedule[]>(INITIAL_SCHEDULES);
  const [lastActionNote, setLastActionNote] = React.useState<string | null>(null);

  const takenCount = schedules.filter((s) => s.status === "taken").length;

  const visibleSchedules = schedules.filter((item) => {
    if (selectedMemberId !== "all" && item.memberId !== selectedMemberId) {
      return false;
    }
    if (statusTab !== "all" && item.status !== statusTab) {
      return false;
    }
    return true;
  });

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

    setLastActionNote(
      `Đã ghi nhận ${target.memberName} uống ${target.dosageText} ${target.medicineName} lúc ${clock} và tự động trừ kho còn ${updatedStock} ${target.unit}.`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Hồ sơ gia đình & Lịch uống thuốc
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Theo dõi dị ứng, bệnh nền, cụm hành vi (ML #3) và dự báo nguy cơ quên cữ kế tiếp (ML #2).
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-xs font-semibold text-teal-800">
          <CalendarCheck2 className="h-4 w-4 text-teal-600" />
          <span>
            Hoàn thành hôm nay: {takenCount}/{schedules.length} cữ
          </span>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 text-teal-600" />
            <span>Thành viên gia đình ({FAMILY_MEMBERS.length})</span>
          </div>
          {selectedMemberId !== "all" ? (
            <button
              type="button"
              onClick={() => setSelectedMemberId("all")}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Xem lịch tất cả thành viên
            </button>
          ) : (
            <Badge variant="teal">Nhấp vào thẻ để lọc lịch riêng</Badge>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {FAMILY_MEMBERS.map((member) => (
            <FamilyMemberCard
              key={member.id}
              member={member}
              selected={selectedMemberId === member.id}
              onSelect={(id) =>
                setSelectedMemberId((curr) => (curr === id ? "all" : id))
              }
            />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Lịch uống thuốc trong ngày
          </h2>
          <div className="flex gap-1.5">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "pending", label: "Chờ uống" },
                { id: "taken", label: "Đã uống" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                  statusTab === tab.id
                    ? "border-teal-600 bg-teal-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {lastActionNote ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{lastActionNote}</span>
          </div>
        ) : null}

        <div className="space-y-3">
          {visibleSchedules.map((schedule) => (
            <ScheduleDoseCard
              key={schedule.id}
              schedule={schedule}
              onMarkTaken={handleMarkTaken}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
