import { Search } from "lucide-react";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { cn } from "@/lib/utils";

export type ShelfFilter = "all" | "expiring" | "low_stock";

interface ShelfFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: ShelfFilter;
  onFilterChange: (mode: ShelfFilter) => void;
  counts: Record<ShelfFilter, number>;
}

const FILTER_TABS: { id: ShelfFilter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "expiring", label: "Sắp hết hạn" },
  { id: "low_stock", label: "Sắp hết số lượng" },
];

/** Thanh tìm kiếm và lọc kệ thuốc bằng chữ lớn, chạm dễ dàng. */
export function ShelfFilterBar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
}: ShelfFilterBarProps) {
  return (
    <div className="surface-apothecary flex flex-col gap-2.5 rounded-[18px] p-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#425449]" />
        <ApothecaryInput
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm tên thuốc hoặc công dụng (hạ sốt, huyết áp...)"
          aria-label="Tìm thuốc trong tủ"
          className="pl-10"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              aria-pressed={active}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-[13px] font-semibold transition-all",
                active
                  ? "bg-[#14281D] text-[#FFFDF9] shadow-xs"
                  : "bg-[#EFECE4] text-[#14281D] hover:bg-[#E3DDD2]",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[12px] font-bold tabular-nums",
                  active
                    ? "bg-[#FFFDF9]/20 text-[#FFFDF9]"
                    : "bg-[#FFFDF9] text-[#425449]",
                )}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
