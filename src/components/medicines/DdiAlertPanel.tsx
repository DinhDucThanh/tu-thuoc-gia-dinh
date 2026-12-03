import { RefreshCw, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DdiAlert, DdiSeverity } from "@/types/medical";

interface DdiAlertPanelProps {
  alerts: DdiAlert[];
  lastScannedLabel: string;
  onRescan: () => void;
}

function getSeverityBadgeVariant(severity: DdiSeverity) {
  if (severity === "Nghiêm trọng") return "destructive";
  if (severity === "Trung bình") return "warning";
  return "teal";
}

/** Khu vực hiển thị cảnh báo tương tác cặp thuốc (DDI) từ mô hình ML #4. */
export function DdiAlertPanel({
  alerts,
  lastScannedLabel,
  onRescan,
}: DdiAlertPanelProps) {
  return (
    <aside className="space-y-3 rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-red-600" />
            <span>Cảnh báo tương tác DDI (ML #4)</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Mô hình `ddi_model.joblib` rà soát chéo các thuốc đang có trong tủ.
          </p>
        </div>
        <Button type="button" variant="outline" size="xs" onClick={onRescan}>
          <RefreshCw className="h-3 w-3" />
          Quét lại
        </Button>
      </div>

      <div className="rounded-xl border border-teal-100 bg-teal-50/50 px-3 py-2 text-[11px] font-medium text-teal-800">
        {lastScannedLabel} · Phát hiện {alerts.length} cặp cần lưu ý
      </div>

      {alerts.length === 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
          Không phát hiện tương tác thuốc đáng kể nào trong danh mục tủ thuốc hiện tại.
        </div>
      ) : (
        <div className="space-y-2.5">
          {alerts.map((alert) => {
            const isSevere = alert.severity === "Nghiêm trọng";
            return (
              <div
                key={alert.id}
                className={cn(
                  "space-y-2 rounded-xl border p-3 text-xs",
                  isSevere
                    ? "border-red-200 bg-red-50/70"
                    : "border-slate-200 bg-slate-50/70",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-bold text-slate-900">
                    {alert.drugA} × {alert.drugB}
                  </span>
                  <Badge variant={getSeverityBadgeVariant(alert.severity)}>
                    {alert.severity} · {alert.confidencePercent}%
                  </Badge>
                </div>
                <p className="leading-relaxed text-slate-700">
                  {alert.mechanism}
                </p>
                <p className="rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-800">
                  Khuyến nghị: {alert.recommendation}
                </p>
                {alert.affectedMembers.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                    <span>Ảnh hưởng:</span>
                    {alert.affectedMembers.map((name) => (
                      <Badge key={name} variant="secondary" className="text-[10px]">
                        {name}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
