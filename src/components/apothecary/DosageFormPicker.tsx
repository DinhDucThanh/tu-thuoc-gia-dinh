import {
  DosageFormSvg,
  getDosageFormLabel,
} from "@/components/illustrations/DosageFormSvg";
import { DOSAGE_STOCK_CONFIG } from "@/lib/apothecary/dosage-stock";
import { cn } from "@/lib/utils";
import type { DosageForm } from "@/types/medical";

const FORM_OPTIONS: { id: DosageForm; label: string }[] = [
  { id: "tablet", label: "Viên nén" },
  { id: "capsule", label: "Viên nang" },
  { id: "sachet", label: "Gói bột" },
  { id: "syrup", label: "Chai siro" },
];

interface DosageFormPickerProps {
  value: DosageForm;
  onSelect: (form: DosageForm) => void;
}

/** Bộ chọn dạng bào chế kèm xem trước hình minh họa SVG. */
export function DosageFormPicker({ value, onSelect }: DosageFormPickerProps) {
  return (
    <div className="space-y-2 rounded-xl bg-[#F7F5F0] p-3">
      <div className="flex items-center gap-3">
        <DosageFormSvg form={value} size="md" />
        <div>
          <p className="text-[12px] font-semibold text-[#425449]">
            Dạng bào chế
          </p>
          <p className="font-serif text-[16px] font-semibold text-[#14281D]">
            {getDosageFormLabel(value)}
          </p>
          <p className="text-[12px] font-medium text-[#425449]">
            {DOSAGE_STOCK_CONFIG[value].pickerHint}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {FORM_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={cn(
              "min-h-[38px] rounded-lg px-2 text-[12px] font-semibold transition-colors",
              value === opt.id
                ? "bg-[#14281D] text-[#FFFDF9]"
                : "bg-[#FFFDF9] text-[#425449] hover:bg-[#EFECE4]",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
