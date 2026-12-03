import { CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MedicationSchedule } from "@/types/medical";

interface TodayDoseListProps {
  doses: MedicationSchedule[];
  nextDoseId?: string;
  onMarkTaken: (scheduleId: string) => void;
}

/** Danh sách các cữ thuốc trong ngày của thành viên đang chọn. */
export function TodayDoseList({
  doses,
  nextDoseId,
  onMarkTaken,
}: TodayDoseListProps) {
  const remainingDoses = doses.filter((dose) => dose.id !== nextDoseId);

  return (
    <section className="space-y-3">
      <h2 className="text-[22px] font-bold text-[#0F172A]">
        Các cữ thuốc khác trong ngày ({remainingDoses.length})
      </h2>

      {remainingDoses.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5 text-base text-slate-700">
          Hôm nay không còn cữ thuốc nào khác ngoài cữ ở trên.
        </div>
      ) : (
        <div className="space-y-3">
          {remainingDoses.map((dose) => {
            const isTaken = dose.status === "taken";
            return (
              <div
                key={dose.id}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-2xl border-2 bg-white p-5 sm:flex-row sm:items-center",
                  isTaken ? "border-emerald-300 bg-emerald-50/40" : "border-[#CBD5E1]",
                )}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-base font-bold text-[#0F172A]">
                      <Clock className="h-4 w-4 text-[#0F766E]" />
                      {dose.timeLabel}
                    </span>
                    <span className="text-lg font-bold text-[#0F172A]">
                      {dose.medicineName}
                    </span>
                  </div>
                  <p className="text-base font-medium text-slate-700">
                    Uống {dose.dosageText} · {dose.mealRelation} · Còn{" "}
                    {dose.stockRemaining} {dose.unit}
                  </p>
                </div>

                <div className="shrink-0">
                  {isTaken ? (
                    <Badge variant="success" className="px-3.5 py-2 text-base">
                      <CheckCircle2 className="h-5 w-5" />
                      Đã uống lúc {dose.takenAtLabel ?? "hôm nay"}
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => onMarkTaken(dose.id)}
                      className="h-12 rounded-xl bg-[#0F766E] px-5 text-base font-bold text-white hover:bg-[#115E59]"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      Đã uống
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
