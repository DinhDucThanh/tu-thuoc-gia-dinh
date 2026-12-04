import { CheckCircle2, ClockAlert, Trash2 } from "lucide-react";
import {
  DosageFormSvg,
  inferDosageForm,
} from "@/components/illustrations/DosageFormSvg";
import { Button } from "@/components/ui/button";
import type { MedicationSchedule } from "@/types/medical";

interface DoseOrganizerTimelineProps {
  doses: MedicationSchedule[];
  nextDoseId?: string;
  busyDoseId?: string | null;
  onMarkTaken: (scheduleId: string) => void;
  onMarkSkipped?: (scheduleId: string, status: "skipped" | "missed") => void;
  onDeleteSchedule?: (scheduleDbId: string) => void;
}

/** Khay chia các cữ thuốc khác trong ngày giống hộp chia thuốc vật lý. */
export function DoseOrganizerTimeline({
  doses,
  nextDoseId,
  busyDoseId,
  onMarkTaken,
  onMarkSkipped,
  onDeleteSchedule,
}: DoseOrganizerTimelineProps) {
  const otherDoses = doses.filter((dose) => dose.id !== nextDoseId);

  return (
    <section className="space-y-3 rounded-[22px] bg-[#EFECE4]/85 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-[18px] font-semibold text-[#14281D]">
          Các cữ khác trong ngày
        </h2>
        <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-[#425449]">
          {otherDoses.length} cữ
        </span>
      </div>

      {otherDoses.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFDF9] p-4 text-[14px] text-[#425449]">
          Hôm nay không còn cữ thuốc nào khác ngoài tấm vé ở trên.
        </div>
      ) : (
        <div className="space-y-2.5">
          {otherDoses.map((dose) => {
            const isTaken = dose.status === "taken";
            const isSkipped = dose.status === "skipped" || dose.status === "missed";
            const isBusy = busyDoseId === dose.id;
            const form = inferDosageForm(dose.medicineName, dose.unit);
            return (
              <div
                key={dose.id}
                className="flex flex-col justify-between gap-3 rounded-2xl bg-[#FFFDF9] p-3 shadow-[0_6px_16px_-10px_rgba(20,40,29,0.14)] sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7F5F0]">
                    <DosageFormSvg form={form} size="sm" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[16px] font-bold tabular-nums text-[#C85A32]">
                        {dose.timeLabel}
                      </span>
                      <span className="text-[15px] font-bold text-[#14281D]">
                        {dose.medicineName}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#425449]">
                      Uống {dose.dosageText}, {dose.mealRelation.toLowerCase()} (còn{" "}
                      {dose.stockRemaining} {dose.unit})
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {isTaken ? (
                    <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#E6EFE9] px-3 py-1 text-[13px] font-semibold text-[#1B4332]">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Đã uống {dose.takenAtLabel ?? "hôm nay"}
                    </span>
                  ) : isSkipped ? (
                    <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1 text-[13px] font-semibold text-[#B45309]">
                      <ClockAlert className="h-3.5 w-3.5 shrink-0" />
                      {dose.status === "missed" ? "Đã lỡ cữ" : "Đã bỏ qua"}
                    </span>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => onMarkTaken(dose.id)}
                        className="min-h-[38px] rounded-xl border-[#1B4332]/30 bg-[#FFFDF9] px-3 text-[13px] font-bold text-[#1B4332] hover:bg-[#E6EFE9]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isBusy ? "Đang lưu..." : "Đã uống"}
                      </Button>
                      {onMarkSkipped ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => onMarkSkipped(dose.id, "skipped")}
                          className="min-h-[38px] rounded-xl border-[#E3DDD2] bg-[#F7F5F0] px-2.5 text-[12px] font-semibold text-[#425449] hover:bg-[#EFECE4]"
                        >
                          Bỏ qua
                        </Button>
                      ) : null}
                    </>
                  )}

                  {onDeleteSchedule && dose.scheduleDbId ? (
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(dose.scheduleDbId!)}
                      aria-label={`Xóa lịch uống ${dose.medicineName}`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-[#B91C1C]/70 transition-colors hover:bg-[#FDF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
