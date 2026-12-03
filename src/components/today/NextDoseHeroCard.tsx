import { BellRing, CheckCircle2, Clock, PackageCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FamilyMember, MedicationSchedule } from "@/types/medical";

interface NextDoseHeroCardProps {
  member: FamilyMember;
  nextDose?: MedicationSchedule;
  onMarkTaken: (scheduleId: string) => void;
}

/** Thẻ trung tâm hiển thị cữ thuốc sắp tới với chữ lớn và nút bấm cao 56px. */
export function NextDoseHeroCard({
  member,
  nextDose,
  onMarkTaken,
}: NextDoseHeroCardProps) {
  if (!nextDose) {
    return (
      <section className="rounded-2xl border-2 border-emerald-600 bg-white p-6 shadow-xs sm:p-7">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-[#0F172A]">
              {member.shortName} đã uống đủ thuốc hôm nay!
            </h2>
            <p className="mt-1 text-base text-slate-700 sm:text-lg">
              Tất cả cữ thuốc trong ngày đã được ghi nhận và cập nhật số lượng trong tủ.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const needsReminder = nextDose.missedDoseRiskPercent >= 50;

  return (
    <section className="rounded-2xl border-2 border-[#0F766E] bg-white p-6 shadow-xs sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <span className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-base font-bold text-white">
          <Clock className="h-5 w-5" />
          Cữ thuốc sắp tới · {nextDose.timeLabel}
        </span>

        {needsReminder ? (
          <Badge variant="warning" className="px-3.5 py-1.5 text-sm sm:text-base">
            <BellRing className="h-4 w-4" />
            Hay quên cữ này
          </Badge>
        ) : (
          <Badge variant="teal" className="px-3.5 py-1.5 text-sm sm:text-base">
            {member.habitLabel}
          </Badge>
        )}
      </div>

      <div className="space-y-2 pb-5">
        <h2 className="text-[26px] leading-tight font-extrabold text-[#0F172A] sm:text-[32px]">
          {nextDose.medicineName}
        </h2>
        <p className="text-xl font-bold text-[#0F766E] sm:text-2xl">
          Uống {nextDose.dosageText} · {nextDose.mealRelation}
        </p>
        {nextDose.plainReminder ? (
          <p className="text-base text-slate-700 sm:text-lg">
            Ghi chú: {nextDose.plainReminder}
          </p>
        ) : null}
        <p className="inline-flex items-center gap-2 pt-1 text-base font-medium text-slate-700">
          <PackageCheck className="h-5 w-5 text-[#0F766E]" />
          <span>
            Trong tủ còn:{" "}
            <strong>
              {nextDose.stockRemaining} {nextDose.unit}
            </strong>
          </span>
        </p>
      </div>

      <Button
        type="button"
        onClick={() => onMarkTaken(nextDose.id)}
        className="h-14 w-full rounded-2xl bg-[#0F766E] text-lg font-extrabold tracking-wide text-white shadow-sm hover:bg-[#115E59]"
      >
        <CheckCircle2 className="h-6 w-6" />
        TÔI ĐÃ UỐNG THUỐC
      </Button>
    </section>
  );
}
