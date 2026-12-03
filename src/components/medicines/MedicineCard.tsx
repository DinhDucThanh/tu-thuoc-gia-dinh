import { CalendarClock, Package, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateVN, getDaysUntilExpiry } from "@/lib/mock-data/medicines-data";
import { cn } from "@/lib/utils";
import type { Medicine } from "@/types/medical";

interface MedicineCardProps {
  medicine: Medicine;
  onEdit: (medicine: Medicine) => void;
  onDelete: (id: string) => void;
}

/** Thẻ thuốc phẳng tối đa 2 lớp, chữ 16px–20px dễ đọc và vùng chạm ≥ 44px. */
export function MedicineCard({
  medicine,
  onEdit,
  onDelete,
}: MedicineCardProps) {
  const daysLeft = getDaysUntilExpiry(medicine.expiryDate);
  const isExpired = daysLeft <= 0;
  const isExpiringSoon = daysLeft > 0 && daysLeft <= 30;
  const isLowStock = medicine.quantity <= medicine.minStockAlert;
  const formattedDate = formatDateVN(medicine.expiryDate);

  return (
    <article
      className={cn(
        "flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm",
        isExpired || isExpiringSoon
          ? "border-[#CBD5E1] border-l-4 border-l-[#B45309]"
          : "border-[#CBD5E1]",
      )}
    >
      <div className="space-y-3">
        <h3 className="text-xl font-bold text-[#0F172A]">{medicine.name}</h3>
        <p className="text-base leading-relaxed text-[#334155]">
          <strong className="text-[#0F172A]">Công dụng:</strong>{" "}
          {medicine.mainPurpose}
        </p>

        <div className="space-y-2 border-t border-slate-200 pt-3 text-base">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-medium text-[#334155]">
              <Package className="h-5 w-5 text-[#0F766E]" />
              Số lượng còn:
            </span>
            {isLowStock ? (
              <Badge variant="warning">
                Sắp hết: {medicine.quantity} {medicine.unit}
              </Badge>
            ) : (
              <span className="font-bold text-[#0F766E]">
                {medicine.quantity} {medicine.unit}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-medium text-[#334155]">
              <CalendarClock className="h-5 w-5 text-[#0F766E]" />
              Hạn sử dụng:
            </span>
            {isExpired ? (
              <Badge variant="destructive">Hết hạn ({formattedDate})</Badge>
            ) : isExpiringSoon ? (
              <Badge variant="warning">
                Còn {daysLeft} ngày ({formattedDate})
              </Badge>
            ) : (
              <span className="font-bold text-[#0F172A]">{formattedDate}</span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-3 border-t border-slate-200 pt-3.5">
        <button
          type="button"
          onClick={() => onEdit(medicine)}
          aria-label={`Sửa ${medicine.name}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 text-base font-semibold text-[#0F172A] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
        >
          <Pencil className="h-4 w-4" />
          Sửa
        </button>
        <button
          type="button"
          onClick={() => onDelete(medicine.id)}
          aria-label={`Xóa ${medicine.name}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] px-4 text-base font-semibold text-[#DC2626] transition-colors hover:bg-red-100"
        >
          <Trash2 className="h-4 w-4" />
          Xóa
        </button>
      </div>
    </article>
  );
}
