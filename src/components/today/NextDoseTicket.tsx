import {
  BellRing,
  CheckCircle2,
  Moon,
  PackageCheck,
  Sun,
  Sunrise,
} from "lucide-react";
import {
  DosageFormSvg,
  getDosageFormLabel,
  inferDosageForm,
} from "@/components/illustrations/DosageFormSvg";
import { Button } from "@/components/ui/button";
import type { FamilyMember, MedicationSchedule } from "@/types/medical";

interface NextDoseTicketProps {
  member: FamilyMember;
  nextDose?: MedicationSchedule;
  onMarkTaken: (scheduleId: string) => void;
}

function getTimeSlotInfo(timeLabel: string) {
  const hour = Number(timeLabel.split(":")[0] ?? 12);
  if (hour < 11) return { label: "Buổi sáng", Icon: Sunrise };
  if (hour < 18) return { label: "Buổi trưa chiều", Icon: Sun };
  return { label: "Buổi tối", Icon: Moon };
}

/** Tấm vé cữ thuốc tiếp theo mang cảm giác thẻ thuốc vật lý, chữ lớn, dễ bấm. */
export function NextDoseTicket({
  member,
  nextDose,
  onMarkTaken,
}: NextDoseTicketProps) {
  if (!nextDose) {
    return (
      <section className="surface-ticket rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-col items-start gap-3.5 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E6EFE9] text-[#1B4332]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-[22px] font-semibold leading-snug text-[#14281D]">
              {member.shortName} đã uống đủ thuốc hôm nay
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed text-[#425449]">
              Mọi cữ thuốc trong ngày của {member.shortName} đều đã được ghi nhận và tự động cập nhật số lượng trong tủ thuốc.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const { label: periodLabel, Icon: PeriodIcon } = getTimeSlotInfo(
    nextDose.timeLabel,
  );
  const dosageForm = inferDosageForm(nextDose.medicineName, nextDose.unit);
  const needsReminder = nextDose.missedDoseRiskPercent >= 50;

  return (
    <section className="surface-ticket overflow-hidden rounded-[24px]">
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FBF0EA]/85 px-5 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-[14px] font-bold text-[#9A3D1C]">
          <PeriodIcon className="h-4 w-4 shrink-0 text-[#C85A32]" />
          <span>Tấm vé cữ thuốc tiếp theo</span>
          <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[12px] text-[#14281D]">
            {periodLabel}
          </span>
        </div>

        {needsReminder ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C85A32] px-2.5 py-0.5 text-[12px] font-bold text-[#FFFDF9]">
            <BellRing className="h-3.5 w-3.5" />
            {member.habitLabel}
          </span>
        ) : null}
      </div>

      <div className="px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums text-[#C85A32] sm:text-[38px]">
                {nextDose.timeLabel}
              </span>
              <span className="text-[14px] font-semibold text-[#425449]">
                Dành cho {member.shortName}
              </span>
            </div>

            <h2 className="font-serif text-[22px] font-semibold leading-tight text-[#14281D] sm:text-[26px]">
              {nextDose.medicineName}
            </h2>

            <div className="flex flex-wrap gap-2 pt-0.5">
              <span className="rounded-xl bg-[#E6EFE9] px-3 py-1 text-[14px] font-bold text-[#14281D]">
                Uống {nextDose.dosageText}
              </span>
              <span className="rounded-xl bg-[#EFECE4] px-3 py-1 text-[14px] font-semibold text-[#14281D]">
                {nextDose.mealRelation}
              </span>
            </div>

            {nextDose.plainReminder ? (
              <p className="text-[14px] leading-relaxed text-[#425449]">
                {nextDose.plainReminder}
              </p>
            ) : null}

            <p className="inline-flex items-center gap-1.5 pt-0.5 text-[14px] text-[#425449]">
              <PackageCheck className="h-4 w-4 text-[#1B4332]" />
              <span>
                Trong tủ còn{" "}
                <strong className="font-bold text-[#14281D]">
                  {nextDose.stockRemaining} {nextDose.unit}
                </strong>
              </span>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-1.5 self-start sm:self-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#F7F5F0] shadow-[inset_0_2px_6px_rgba(20,40,29,0.08)] sm:h-24 sm:w-24">
              <DosageFormSvg form={dosageForm} size="lg" />
            </div>
            <span className="text-[12px] font-semibold text-[#425449]">
              {getDosageFormLabel(dosageForm)}
            </span>
          </div>
        </div>
      </div>

      <div className="ticket-divider" aria-hidden="true" />

      <div className="bg-[#FFFDF9] px-5 py-4 sm:px-6">
        <Button
          type="button"
          onClick={() => onMarkTaken(nextDose.id)}
          className="h-12 min-h-[48px] w-full rounded-2xl bg-[#1B4332] text-[15px] font-bold tracking-wide text-[#FFFDF9] shadow-[0_10px_22px_-10px_rgba(20,40,29,0.5)] transition-all hover:bg-[#14281D] sm:text-[16px]"
        >
          <CheckCircle2 className="h-5 w-5" />
          TÔI ĐÃ UỐNG THUỐC
        </Button>
      </div>
    </section>
  );
}
