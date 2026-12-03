import { AlertOctagon } from "lucide-react";
import type { DdiAlert } from "@/types/medical";

interface DrugConflictBannerProps {
  alerts: DdiAlert[];
}

/** Banner cảnh báo đỏ dễ hiểu khi có 2 thuốc kỵ nhau trong tủ. */
export function DrugConflictBanner({ alerts }: DrugConflictBannerProps) {
  if (alerts.length === 0) return null;

  return (
    <section
      role="alert"
      className="rounded-2xl border border-[#DC2626]/30 border-l-4 border-l-[#DC2626] bg-[#FEF2F2] p-5 text-[#991B1B]"
    >
      <div className="flex items-start gap-3">
        <AlertOctagon className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-[#991B1B]">
            Cảnh báo uống chung thuốc: Có {alerts.length} cặp thuốc kỵ nhau trong tủ
          </h2>
          <ul className="space-y-1.5 text-base leading-relaxed">
            {alerts.map((alert) => (
              <li key={alert.id}>
                <strong>
                  {alert.drugA} và {alert.drugB}:
                </strong>{" "}
                {alert.plainWarning}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
