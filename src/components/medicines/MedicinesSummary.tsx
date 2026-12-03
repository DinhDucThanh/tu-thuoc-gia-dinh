import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDaysUntilExpiry } from "@/lib/mock-data/medicines-data";
import type { Medicine } from "@/types/medical";

interface MedicinesSummaryProps {
  totalCount: number;
  expiringMedicines: Medicine[];
  lowStockCount: number;
  ddiCount: number;
  isFilteringExpiring: boolean;
  onToggleExpiringFilter: () => void;
}

/** Khối cảnh báo hạn sử dụng ≤ 30 ngày và 4 chỉ số tổng quan tủ thuốc. */
export function MedicinesSummary({
  totalCount,
  expiringMedicines,
  lowStockCount,
  ddiCount,
  isFilteringExpiring,
  onToggleExpiringFilter,
}: MedicinesSummaryProps) {
  return (
    <div className="space-y-4">
      {expiringMedicines.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold">
                Cảnh báo hạn dùng (≤ 30 ngày): {expiringMedicines.length} loại thuốc sắp hết hạn
              </span>
              <p className="mt-0.5 text-amber-800">
                {expiringMedicines
                  .map((m) => `${m.name} (còn ${getDaysUntilExpiry(m.expiryDate)} ngày)`)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
            onClick={onToggleExpiringFilter}
          >
            {isFilteringExpiring ? "Xem tất cả" : "Lọc thuốc sắp hết hạn"}
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-teal-100 bg-white p-4">
          <p className="text-xs text-slate-500">Tổng đầu thuốc</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalCount}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-4">
          <p className="text-xs text-slate-500">Sắp hết hạn (≤ 30 ngày)</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {expiringMedicines.length}
          </p>
        </div>
        <div className="rounded-2xl border border-teal-100 bg-white p-4">
          <p className="text-xs text-slate-500">Sắp hết tồn kho</p>
          <p className="mt-1 text-2xl font-bold text-teal-700">{lowStockCount}</p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-white p-4">
          <p className="text-xs text-slate-500">Cảnh báo DDI (ML #4)</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{ddiCount}</p>
        </div>
      </div>
    </div>
  );
}
