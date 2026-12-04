"use client";

import * as React from "react";
import Link from "next/link";
import { inferDosageForm } from "@/components/illustrations/DosageFormSvg";
import { ApothecaryDialog } from "@/components/ui/apothecary-dialog";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { DOSAGE_STOCK_CONFIG } from "@/lib/apothecary/dosage-stock";
import { cn } from "@/lib/utils";
import type { DosageForm, FamilyMember, MedicationSchedule, Medicine, ScheduleDraft } from "@/types/medical";
import { ScheduleTimePicker } from "./ScheduleTimePicker";

interface ScheduleFormModalProps {
  open: boolean;
  onClose: () => void;
  members: FamilyMember[];
  medicines: Medicine[];
  defaultMemberId?: string;
  onSave: (draft: ScheduleDraft) => Promise<void>;
}

const MEAL_OPTIONS: MedicationSchedule["mealRelation"][] = ["Trước ăn", "Sau ăn", "Trong bữa ăn", "Bất kỳ"];

function resolveForm(med?: Medicine): DosageForm {
  if (!med) return "tablet";
  return med.dosageForm ?? inferDosageForm(med.name, med.unit);
}

/** Hộp thoại tạo lịch uống thuốc gắn thành viên với thuốc thật trong tủ. */
export function ScheduleFormModal({ open, onClose, members, medicines, defaultMemberId, onSave }: ScheduleFormModalProps) {
  const initialForm = resolveForm(medicines[0]);
  const [familyMemberId, setFamilyMemberId] = React.useState(defaultMemberId || members[0]?.id || "");
  const [medicineId, setMedicineId] = React.useState(medicines[0]?.id || "");
  const [dosageAmount, setDosageAmount] = React.useState(DOSAGE_STOCK_CONFIG[initialForm].defaultDoseAmount);
  const [dosageUnit, setDosageUnit] = React.useState(medicines[0]?.unit || DOSAGE_STOCK_CONFIG[initialForm].unit);
  const [mealRelation, setMealRelation] = React.useState<MedicationSchedule["mealRelation"]>("Sau ăn");
  const [timesOfDay, setTimesOfDay] = React.useState<string[]>(["08:00"]);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const selectedMedicine = medicines.find((m) => m.id === medicineId) ?? medicines[0];
  const selectedForm = resolveForm(selectedMedicine);

  const handleSelectMedicine = (nextId: string) => {
    setMedicineId(nextId);
    const chosen = medicines.find((m) => m.id === nextId);
    const nextForm = resolveForm(chosen);
    setDosageUnit(chosen?.unit || DOSAGE_STOCK_CONFIG[nextForm].unit);
    setDosageAmount(DOSAGE_STOCK_CONFIG[nextForm].defaultDoseAmount);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!familyMemberId || !medicineId) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        familyMemberId,
        medicineId,
        dosageAmount: Math.max(0.5, dosageAmount),
        dosageUnit: dosageUnit.trim() || "viên",
        timesOfDay,
        mealRelation,
        notes,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không tạo được lịch uống thuốc.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ApothecaryDialog
      open={open}
      onClose={onClose}
      title="Tạo lịch nhắc uống thuốc"
      description="Chọn thành viên, thuốc trong tủ và khung giờ uống hằng ngày."
    >
      {members.length === 0 || medicines.length === 0 ? (
        <div className="space-y-3 rounded-xl bg-[#F7F5F0] p-4 text-[14px] text-[#425449]">
          <p>
            Để tạo lịch uống, gia đình cần có ít nhất{" "}
            <strong className="text-[#14281D]">1 hồ sơ thành viên</strong> và{" "}
            <strong className="text-[#14281D]">1 loại thuốc trong tủ</strong>.
          </p>
          <div className="flex flex-wrap gap-2">
            {members.length === 0 ? (
              <Link href="/family" onClick={onClose} className="inline-flex min-h-[38px] items-center rounded-xl bg-[#1B4332] px-4 text-[13px] font-bold text-[#FFFDF9]">
                Thêm thành viên ngay
              </Link>
            ) : null}
            {medicines.length === 0 ? (
              <Link href="/medicines" onClick={onClose} className="inline-flex min-h-[38px] items-center rounded-xl bg-[#C85A32] px-4 text-[13px] font-bold text-[#FFFDF9]">
                Thêm thuốc vào tủ
              </Link>
            ) : null}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2 text-[14px] font-medium text-[#8A1515]">
              {errorMsg}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Người uống *</label>
              <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="flex min-h-[42px] w-full rounded-xl border border-[#E3DDD2] bg-[#EFECE4]/70 px-3 py-2 text-[14px] text-[#14281D]">
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Thuốc trong tủ *</label>
              <select value={medicineId} onChange={(e) => handleSelectMedicine(e.target.value)} className="flex min-h-[42px] w-full rounded-xl border border-[#E3DDD2] bg-[#EFECE4]/70 px-3 py-2 text-[14px] text-[#14281D]">
                {medicines.map((med) => (
                  <option key={med.id} value={med.id}>{med.name} (còn {med.quantity} {med.unit})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Liều mỗi lần</label>
              <ApothecaryInput type="number" min={0.5} step="0.5" value={dosageAmount} onChange={(e) => setDosageAmount(Math.max(0.5, Number(e.target.value) || 0.5))} />
            </div>
            <div>
              <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Đơn vị</label>
              <ApothecaryInput value={dosageUnit} readOnly className="cursor-default bg-[#F7F5F0] font-semibold text-[#425449]" />
            </div>
            <div>
              <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Bữa ăn</label>
              <select value={mealRelation} onChange={(e) => setMealRelation(e.target.value as MedicationSchedule["mealRelation"])} className="flex min-h-[42px] w-full rounded-xl border border-[#E3DDD2] bg-[#EFECE4]/70 px-3 py-2 text-[14px] text-[#14281D]">
                {MEAL_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] font-semibold text-[#425449]">Chọn nhanh liều:</span>
            {DOSAGE_STOCK_CONFIG[selectedForm].quickDoses.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setDosageAmount(opt.amount)}
                className={cn(
                  "min-h-[34px] rounded-lg px-2.5 text-[12px] font-bold transition-colors",
                  dosageAmount === opt.amount
                    ? "bg-[#14281D] text-[#FFFDF9]"
                    : "bg-[#F7F5F0] text-[#425449] hover:bg-[#EFECE4]",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <ScheduleTimePicker timesOfDay={timesOfDay} onChange={setTimesOfDay} />

          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Lời nhắc ngắn</label>
            <ApothecaryInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ví dụ: Uống với nhiều nước ấm sau cơm" />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="min-h-[42px] rounded-xl px-4 text-[14px] font-semibold">Hủy</Button>
            <Button type="submit" disabled={saving} className="min-h-[42px] rounded-xl bg-[#1B4332] px-5 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]">
              {saving ? "Đang lưu..." : "Lưu lịch uống"}
            </Button>
          </div>
        </form>
      )}
    </ApothecaryDialog>
  );
}
