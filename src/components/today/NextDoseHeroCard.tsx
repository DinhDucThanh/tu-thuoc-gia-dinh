import { BellRing, CheckCircle2, Clock, PackageCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FamilyMember, MedicationSchedule } from "@/types/medical";

interface NextDoseHeroCardProps {
  member: FamilyMember;
  nextDose?: MedicationSchedule;
  onMarkTaken: (scheduleId: string) => void;
}

/** Thẻ trung tâm chiếm ưu thế thị giác với tên thuốc lớn và nút cao 56px. */
export function NextDoseHeroCard({
  member,
  nextDose,
  onMarkTaken,
}: NextDoseHeroCardProps) {
  if (!nextDose) {
    return (
      <section className="rounded-2xl border border-[#CBD5E1] border-t-4 border-t-emerald-600 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-700" />
          <div>
            <h2 className="text-xl font-bold text-[#0F172A] sm:text-2xl">
              {member.shortName} đã uống đủ thuốc hôm nay!
            </h2>
            <p className="mt-1.5 text-base leading-relaxed text-[#334155]">
              Tất cả các cữ thuốc trong ngày đã được ghi nhận và trừ số lượng khỏi tủ thuốc.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const needsReminder = nextDose.missedDoseRiskPercent >= 50;

  return (
    <section className="rounded-2xl border border-[#CBD5E1] border-t-4 border-t-[#0F766E] bg-white p-6 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <span className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-base font-bold text-white">
          <Clock className="h-5 w-5" />
          Cữ sắp tới · {nextDose.timeLabel}
        </span>

        {needsReminder ? (
          <Badge variant="warning">
            <BellRing className="h-4 w-4" />
            Hay quên cữ này
          </Badge>
        ) : (
          <Badge variant="teal">{member.habitLabel}</Badge>
        )}
      </div>

      <div className="space-y-2 pb-6">
        <h2 className="text-2xl font-bold text-[#0F172A]">
          {nextDose.medicineName}
        </h2>
        <p className="text-lg font-bold text-[#0F766E]">
          Uống {nextDose.dosageText} · {nextDose.mealRelation}
        </p>
        {nextDose.plainReminder ? (
          <p className="text-base text-[#334155]">{nextDose.plainReminder}</p>
        ) : null}
        <p className="inline-flex items-center gap-2 pt-1 text-base text-[#334155]">
          <PackageCheck className="h-5 w-5 text-[#0F766E]" />
          <span>
            Trong tủ còn:{" "}
            <strong className="text-[#0F172A]">
              {nextDose.stockRemaining} {nextDose.unit}
            </strong>
          </span>
        </p>
      </div>

      <Button
        type="button"
        onClick={() => onMarkTaken(nextDose.id)}
        className="h-14 w-full rounded-xl bg-[#0F766E] text-lg font-bold text-white shadow-sm hover:bg-[#115E59]"
      >
        <CheckCircle2 className="h-6 w-6" />
        TÔI ĐÃ UỐNG THUỐC
      </Button>
    </section>
  );
}
