import { AlertCircle, CheckCircle2, Clock, PackageCheck, Pill } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MedicationSchedule } from "@/types/medical";

interface ScheduleDoseCardProps {
  schedule: MedicationSchedule;
  onMarkTaken: (id: string) => void;
}

function getRiskStyle(risk: number) {
  if (risk >= 60) {
    return {
      variant: "destructive" as const,
      barColor: "bg-red-500",
      label: "Nguy cơ cao",
    };
  }
  if (risk >= 35) {
    return {
      variant: "warning" as const,
      barColor: "bg-amber-500",
      label: "Cần chú ý",
    };
  }
  return {
    variant: "success" as const,
    barColor: "bg-emerald-500",
    label: "Ổn định",
  };
}

/** Thẻ một cữ uống thuốc trong ngày hiển thị % Nguy cơ quên cữ (ML #2) và nút Đã uống. */
export function ScheduleDoseCard({
  schedule,
  onMarkTaken,
}: ScheduleDoseCardProps) {
  const isTaken = schedule.status === "taken";
  const riskStyle = getRiskStyle(schedule.missedDoseRiskPercent);

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-xs sm:flex-row sm:items-center",
        isTaken
          ? "border-emerald-200 bg-emerald-50/40"
          : "border-teal-100 bg-white",
      )}
    >
      <div className="flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-bold text-white">
            <Clock className="h-3.5 w-3.5" />
            {schedule.timeLabel}
          </span>
          <span className="text-sm font-bold text-slate-900">
            {schedule.medicineName}
          </span>
          <Badge variant="teal">
            <Pill className="h-3 w-3" />
            {schedule.dosageText} · {schedule.mealRelation}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-medium text-slate-800">{schedule.memberName}</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <PackageCheck className="h-3.5 w-3.5 text-teal-600" />
            Tồn kho: <strong>{schedule.stockRemaining}</strong> {schedule.unit}
          </span>
        </div>

        <div className="max-w-md space-y-1 rounded-xl border border-slate-100 bg-slate-50/90 p-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <AlertCircle className="h-3.5 w-3.5 text-teal-600" />
              Nguy cơ quên cữ kế tiếp (ML #2)
            </span>
            <Badge variant={riskStyle.variant}>
              {schedule.missedDoseRiskPercent}% · {riskStyle.label}
            </Badge>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={cn("h-full rounded-full", riskStyle.barColor)}
              style={{ width: `${schedule.missedDoseRiskPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">{schedule.riskReason}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end">
        {isTaken ? (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-100/80 px-3.5 py-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Đã uống ({schedule.takenAtLabel ?? "Hôm nay"}) · Đã trừ kho</span>
          </div>
        ) : (
          <Button
            type="button"
            onClick={() => onMarkTaken(schedule.id)}
            className="h-10 rounded-xl bg-teal-600 px-4 text-white hover:bg-teal-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            Đã uống
          </Button>
        )}
      </div>
    </div>
  );
}
