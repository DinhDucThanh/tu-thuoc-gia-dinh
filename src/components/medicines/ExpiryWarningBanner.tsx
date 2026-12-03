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
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#B45309]/30 border-l-4 border-l-[#B45309] bg-[#FFFBEB] p-5 text-[#92400E]">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#B45309]" />
        <div className="text-base">
          <p className="font-bold text-[#B45309]">
            Lưu ý hạn dùng: Có {expiringMedicines.length} thuốc sắp hết hạn trong 30 ngày
          </p>
          <p className="mt-1">
            {expiringMedicines
              .map((m) => `${m.name} (${formatDateVN(m.expiryDate)})`)
              .join(" · ")}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className="min-h-[44px] border border-[#B45309]/50 bg-white px-4 text-base font-bold text-[#B45309] hover:bg-amber-100/60"
        onClick={onToggleFilter}
      >
        {isFilteringExpiring ? "Xem tất cả thuốc" : "Chỉ xem sắp hết hạn"}
      </Button>
    </div>
  );
}
