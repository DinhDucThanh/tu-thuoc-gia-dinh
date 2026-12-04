"use client";

import * as React from "react";
import Link from "next/link";
import { AlertOctagon, CalendarClock, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateVN } from "@/lib/mock-data/medicines-data";
import type { DdiAlert, Medicine } from "@/types/medical";

interface SafetyShelfBannerProps {
  alerts: DdiAlert[];
  expiringMedicines: Medicine[];
  isFilteringExpiring: boolean;
  onToggleExpiringFilter: () => void;
}

/** Dải cảnh báo an toàn thu gọn ở đầu kệ thuốc: cặp thuốc kỵ nhau và thuốc sắp hết hạn. */
export function SafetyShelfBanner({
  alerts,
  expiringMedicines,
  isFilteringExpiring,
  onToggleExpiringFilter,
}: SafetyShelfBannerProps) {
  const [expandedAlerts, setExpandedAlerts] = React.useState(false);

  if (alerts.length === 0 && expiringMedicines.length === 0) return null;

  const visibleAlerts = expandedAlerts ? alerts : alerts.slice(0, 1);

  return (
    <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
      {alerts.length > 0 ? (
        <section
          role="alert"
          className="rounded-[18px] border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] p-4 text-[#8A1515] shadow-[0_8px_18px_-14px_rgba(185,28,28,0.22)] lg:col-span-7"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
              <div className="space-y-1">
                <h2 className="font-serif text-[16px] font-semibold text-[#8A1515]">
                  Lưu ý uống chung thuốc ({alerts.length} cặp cần tránh)
                </h2>
                <ul className="space-y-2 text-[14px] leading-relaxed">
                  {visibleAlerts.map((alert) => (
                    <li key={alert.id} className="space-y-1">
                      <div>
                        <strong className="font-bold">
                          {alert.drugA} và {alert.drugB}:
                        </strong>{" "}
                        {alert.plainWarning}
                      </div>
                      <Link
                        href={`/family?q=${encodeURIComponent(`Giải thích tương tác giữa ${alert.drugA} và ${alert.drugB} và hướng xử trí an toàn`)}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FFFDF9] px-2.5 py-1 text-[12px] font-bold text-[#1B4332] shadow-xs transition-colors hover:bg-[#EAF4EE]"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#C85A32]" />
                        Nhờ AI giải thích tương tác này
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {alerts.length > 1 ? (
            <button
              type="button"
              onClick={() => setExpandedAlerts((v) => !v)}
              className="mt-2.5 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FFFDF9] px-3 text-[13px] font-bold text-[#8A1515] transition-colors hover:bg-red-100"
            >
              {expandedAlerts ? (
                <>
                  <ChevronUp className="h-4 w-4" />
                  Thu gọn bớt
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" />
                  Xem thêm {alerts.length - 1} cặp thuốc khác
                </>
              )}
            </button>
          ) : null}
        </section>
      ) : null}

      {expiringMedicines.length > 0 ? (
        <section
          className={`flex flex-col justify-between gap-2.5 rounded-[18px] border-l-4 border-l-[#C85A32] bg-[#FBF0EA] p-4 text-[#9A3D1C] shadow-[0_8px_18px_-14px_rgba(200,90,50,0.22)] ${
            alerts.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
            <div>
              <h2 className="font-serif text-[16px] font-semibold text-[#9A3D1C]">
                Sắp hết hạn trong 30 ngày ({expiringMedicines.length})
              </h2>
              <p className="mt-1 text-[14px] leading-relaxed">
                {expiringMedicines
                  .map((m) => `${m.name} (${formatDateVN(m.expiryDate)})`)
                  .join(", ")}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={onToggleExpiringFilter}
            className="min-h-[38px] self-start rounded-xl border-[#C85A32]/35 bg-[#FFFDF9] px-3 text-[13px] font-bold text-[#9A3D1C] hover:bg-[#F7F5F0]"
          >
            {isFilteringExpiring ? "Xem tất cả thuốc" : "Chỉ xem sắp hết hạn"}
          </Button>
        </section>
      ) : null}
    </div>
  );
}
