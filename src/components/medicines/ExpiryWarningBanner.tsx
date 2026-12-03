import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateVN } from "@/lib/mock-data/medicines-data";
import type { Medicine } from "@/types/medical";

interface ExpiryWarningBannerProps {
  expiringMedicines: Medicine[];
  isFilteringExpiring: boolean;
  onToggleFilter: () => void;
}

/** Banner nhắc nhở các loại thuốc sắp hết hạn trong vòng 30 ngày tới. */
export function ExpiryWarningBanner({
  expiringMedicines,
  isFilteringExpiring,
  onToggleFilter,
}: ExpiryWarningBannerProps) {
  if (expiringMedicines.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] px-5 py-4 text-[#92400E]">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#D97706]" />
        <div className="text-base">
          <p className="font-extrabold">
            Lưu ý hạn dùng: Có {expiringMedicines.length} thuốc sắp hết hạn trong 30 ngày
          </p>
          <p className="mt-0.5">
            {expiringMedicines
              .map((m) => `${m.name} (${formatDateVN(m.expiryDate)})`)
              .join(" · ")}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11 border-2 border-[#D97706] bg-white px-4 text-base font-bold text-[#92400E] hover:bg-amber-100"
        onClick={onToggleFilter}
      >
        {isFilteringExpiring ? "Xem tất cả thuốc" : "Chỉ xem thuốc sắp hết hạn"}
      </Button>
    </div>
  );
}
