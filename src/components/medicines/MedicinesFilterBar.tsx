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
  { id: "all", label: "Tất cả" },
  { id: "expiring", label: "Sắp hết hạn ≤ 30 ngày" },
  { id: "low_stock", label: "Sắp hết hàng" },
];

/** Thanh tìm kiếm và lọc nhanh danh mục thuốc theo HSD hoặc tồn kho. */
export function MedicinesFilterBar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
}: MedicinesFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo tên thuốc, hoạt chất hoặc nhóm thuốc..."
          className="pl-9"
        />
      </div>
      {FILTER_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onFilterChange(tab.id)}
          className={cn(
            "rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
            filter === tab.id
              ? "border-teal-600 bg-teal-600 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
