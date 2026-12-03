import { CalendarClock, MapPin, Pencil, Pill, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getDaysUntilExpiry } from "@/lib/mock-data/medicines-data";
import { cn } from "@/lib/utils";
import type { Medicine } from "@/types/medical";

interface MedicineCardProps {
  medicine: Medicine;
  onEdit: (medicine: Medicine) => void;
  onDelete: (id: string) => void;
}

/** Thẻ hiển thị thông tin chi tiết một loại thuốc kèm cảnh báo HSD và tồn kho. */
export function MedicineCard({
  medicine,
  onEdit,
  onDelete,
}: MedicineCardProps) {
  const daysLeft = getDaysUntilExpiry(medicine.expiryDate);
  const isExpired = daysLeft <= 0;
  const isExpiringSoon = daysLeft > 0 && daysLeft <= 30;
  const isLowStock = medicine.quantity <= medicine.minStockAlert;

  return (
    <article
      className={cn(
        "flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition-shadow hover:shadow-sm",
        isExpired || isExpiringSoon
          ? "border-amber-300/90 ring-1 ring-amber-100"
          : "border-teal-100",
      )}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Pill className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {medicine.name}
              </h3>
              <p className="text-xs text-slate-500">
                Hoạt chất: {medicine.genericName} · {medicine.strength}
              </p>
            </div>
          </div>
          <Badge variant="teal">{medicine.category}</Badge>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {isExpired ? (
            <Badge variant="destructive">Đã hết hạn ({medicine.expiryDate})</Badge>
          ) : isExpiringSoon ? (
            <Badge variant="destructive">
              HSD còn {daysLeft} ngày ({medicine.expiryDate})
            </Badge>
          ) : (
            <Badge variant="outline" className="text-slate-600">
              <CalendarClock className="h-3 w-3 text-teal-600" />
              HSD: {medicine.expiryDate}
            </Badge>
          )}

          {isLowStock ? (
            <Badge variant="warning">
              Sắp hết: {medicine.quantity} {medicine.unit}
            </Badge>
          ) : (
            <Badge variant="success">
              Còn {medicine.quantity} {medicine.unit}
            </Badge>
          )}
        </div>

        <p className="text-xs leading-relaxed text-slate-600">
          {medicine.usageInstructions}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-teal-600" />
          {medicine.storageLocation}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(medicine)}
            aria-label={`Sửa ${medicine.name}`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
          >
            <Pencil className="h-3 w-3" />
            Sửa
          </button>
          <button
            type="button"
            onClick={() => onDelete(medicine.id)}
            aria-label={`Xóa ${medicine.name}`}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
          >
            <Trash2 className="h-3 w-3" />
            Xóa
          </button>
        </div>
      </div>
    </article>
  );
}
