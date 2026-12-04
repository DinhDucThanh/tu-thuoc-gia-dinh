import Link from "next/link";
import { AlertTriangle, MapPin, Pencil, Sparkles, Trash2 } from "lucide-react";
import { DosageFormSvg, getDosageFormLabel, inferDosageForm } from "@/components/illustrations/DosageFormSvg";
import { formatCardStockExtra, formatQuantityValue, getCardStockReferenceMax } from "@/lib/apothecary/dosage-stock";
import { formatDateVN, getDaysUntilExpiry } from "@/lib/mock-data/medicines-data";
import { cn } from "@/lib/utils";
import type { FamilyMember, Medicine } from "@/types/medical";

interface MedicineBottleCardProps {
  medicine: Medicine;
  activeMember: FamilyMember | null;
  todayIso: string;
  onEdit: (medicine: Medicine) => void;
  onDelete: (id: string) => void;
}

function matchesMemberAllergy(medicine: Medicine, member: FamilyMember | null): string | null {
  if (!member) return null;
  const haystack = `${medicine.name} ${medicine.genericName}`.toLowerCase();
  for (const allergen of member.allergies) {
    const token = allergen.toLowerCase();
    if (haystack.includes(token)) return allergen;
    if (token === "penicillin" && haystack.includes("amoxicillin")) return "Penicillin";
  }
  return null;
}

/** Thẻ thuốc trên kệ Apothecary: dạng bào chế, tồn kho thật và nhãn sắp hết hạn ≤ 30 ngày. */
export function MedicineBottleCard({ medicine, activeMember, todayIso, onEdit, onDelete }: MedicineBottleCardProps) {
  const daysLeft = getDaysUntilExpiry(medicine.expiryDate, todayIso);
  const hasExpiry = Boolean(medicine.expiryDate);
  const isExpired = hasExpiry && daysLeft <= 0;
  const isExpiringSoon = hasExpiry && daysLeft > 0 && daysLeft <= 30;
  const isLowStock = medicine.quantity <= medicine.minStockAlert;
  const dosageForm = medicine.dosageForm ?? inferDosageForm(medicine.name, medicine.unit);
  const matchedAllergy = matchesMemberAllergy(medicine, activeMember);

  const stockMax = getCardStockReferenceMax(dosageForm, medicine.quantity, medicine.minStockAlert, medicine.strength);
  const stockExtra = formatCardStockExtra(dosageForm, medicine.quantity, medicine.unit);
  const stockPercent = Math.min(100, Math.max(8, Math.round((medicine.quantity / stockMax) * 100)));

  return (
    <article
      className={cn(
        "surface-apothecary flex flex-col justify-between overflow-hidden rounded-[20px]",
        matchedAllergy ? "ring-2 ring-[#B91C1C]/45" : "",
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2.5 bg-[#EFECE4]/70 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFFDF9] shadow-xs">
              <DosageFormSvg form={dosageForm} size="md" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#425449]">
                <MapPin className="h-3.5 w-3.5 text-[#C85A32]" />
                {medicine.storageLocation}
              </span>
              <p className="text-[12px] font-medium text-[#425449]">
                {getDosageFormLabel(dosageForm)}
              </p>
            </div>
          </div>

          {isExpired ? (
            <span className="rounded-full bg-[#B91C1C] px-2.5 py-0.5 text-[12px] font-bold text-[#FFFDF9]">
              Đã hết hạn
            </span>
          ) : isExpiringSoon ? (
            <span className="rounded-full bg-[#C85A32] px-2.5 py-0.5 text-[12px] font-bold text-[#FFFDF9]">
              Sắp hết hạn · {daysLeft} ngày
            </span>
          ) : isLowStock ? (
            <span className="rounded-full bg-[#FBF0EA] px-2.5 py-0.5 text-[12px] font-bold text-[#9A3D1C]">
              Sắp hết
            </span>
          ) : null}
        </div>

        <div className="space-y-3 p-4">
          {matchedAllergy && activeMember ? (
            <div className="flex items-center gap-2 rounded-xl bg-[#FDF2F2] px-3 py-1.5 text-[13px] font-bold text-[#8A1515]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
              <span>
                {activeMember.shortName} dị ứng {matchedAllergy}
              </span>
            </div>
          ) : null}

          <div>
            <h3 className="font-serif text-[18px] font-semibold leading-snug text-[#14281D]">
              {medicine.name}
            </h3>
            <p className="mt-0.5 text-[14px] leading-relaxed text-[#425449]">
              {medicine.mainPurpose}
            </p>
          </div>

          {medicine.usageInstructions ? (
            <p className="rounded-xl bg-[#F7F5F0] px-3 py-2 text-[13px] leading-relaxed text-[#14281D]">
              {medicine.usageInstructions}
            </p>
          ) : null}

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="font-medium text-[#425449]">Số lượng còn</span>
              <span
                className={cn(
                  "text-[15px] font-bold tabular-nums",
                  isLowStock ? "text-[#C85A32]" : "text-[#1B4332]",
                )}
              >
                {formatQuantityValue(medicine.quantity)} {medicine.unit}
                {stockExtra ? (
                  <span className="ml-1 text-[12px] font-medium text-[#425449]">({stockExtra})</span>
                ) : null}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-[#EFECE4]"
              aria-hidden="true"
            >
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  isLowStock ? "bg-[#C85A32]" : "bg-[#1B4332]",
                )}
                style={{ width: `${stockPercent}%` }}
              />
            </div>

            <div className="flex items-baseline justify-between pt-0.5 text-[13px]">
              <span className="font-medium text-[#425449]">Hạn sử dụng</span>
              <span
                className={cn(
                  "font-bold tabular-nums",
                  isExpired
                    ? "text-[#B91C1C]"
                    : isExpiringSoon
                      ? "text-[#C85A32]"
                      : "text-[#14281D]",
                )}
              >
                {hasExpiry ? formatDateVN(medicine.expiryDate) : "Chưa ghi hạn"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 px-4 pb-4 pt-1">
        <Link
          href={`/family?q=${encodeURIComponent(`Thuốc ${medicine.name} (${medicine.genericName}) dùng như thế nào và cần lưu ý gì?`)}${activeMember ? `&member=${activeMember.id}` : ""}`}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EAF4EE] px-3 text-[13px] font-bold text-[#1B4332] transition-colors hover:bg-[#D8EDE1]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Hỏi AI
        </Link>
        <button
          type="button"
          onClick={() => onEdit(medicine)}
          aria-label={`Sửa ${medicine.name}`}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#EFECE4] px-3 text-[13px] font-semibold text-[#14281D] transition-colors hover:bg-[#E3DDD2]"
        >
          <Pencil className="h-3.5 w-3.5" />
          Sửa
        </button>
        <button
          type="button"
          onClick={() => onDelete(medicine.id)}
          aria-label={`Xóa ${medicine.name}`}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#FDF2F2] px-3 text-[13px] font-semibold text-[#B91C1C] transition-colors hover:bg-red-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Xóa
        </button>
      </div>
    </article>
  );
}
