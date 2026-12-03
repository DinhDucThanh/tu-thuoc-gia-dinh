import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type MedicineFilterMode = "all" | "expiring" | "low_stock";

interface MedicinesFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: MedicineFilterMode;
  onFilterChange: (mode: MedicineFilterMode) => void;
}

const FILTER_TABS: { id: MedicineFilterMode; label: string }[] = [
  { id: "all", label: "Tất cả thuốc" },
  { id: "expiring", label: "Sắp hết hạn" },
  { id: "low_stock", label: "Sắp hết số lượng" },
];

/** Thanh tìm kiếm và lọc nhanh danh mục thuốc với nút chạm ≥ 44px. */
export function MedicinesFilterBar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
}: MedicinesFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#334155]" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm tên thuốc hoặc công dụng (ví dụ: hạ sốt, huyết áp)..."
          className="pl-11"
        />
      </div>
      <div className="flex flex-wrap gap-2.5">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onFilterChange(tab.id)}
            className={cn(
              "min-h-[44px] rounded-xl border px-4 py-2 text-base font-semibold transition-colors",
              filter === tab.id
                ? "border-[#0F766E] bg-[#0F766E] text-white"
                : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F766E]",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
