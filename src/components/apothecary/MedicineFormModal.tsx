"use client";

import * as React from "react";
import { inferDosageForm } from "@/components/illustrations/DosageFormSvg";
import type { MedicineDraft } from "@/components/shell/FamilyCareContext";
import { ApothecaryDialog } from "@/components/ui/apothecary-dialog";
import { ApothecaryInput, ApothecaryTextarea } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { DosageFormPicker } from "./DosageFormPicker";

const DEFAULT_DRAFT: MedicineDraft = {
  name: "",
  genericName: "",
  mainPurpose: "",
  category: "Giảm đau - Hạ sốt",
  dosageForm: "tablet",
  strength: "",
  quantity: 10,
  unit: "viên",
  minStockAlert: 5,
  expiryDate: "2027-06-30",
  storageLocation: "Tủ thuốc gia đình",
  usageInstructions: "",
};

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">{label}</label>
      {children}
    </div>
  );
}

interface MedicineFormModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: Partial<MedicineDraft> | null;
  mode: "add" | "edit";
  onSave: (values: MedicineDraft) => Promise<void>;
}

/** Hộp thoại thêm hoặc chỉnh sửa thuốc lưu trực tiếp lên Supabase. */
export function MedicineFormModal({
  open,
  onClose,
  initialData,
  mode,
  onSave,
}: MedicineFormModalProps) {
  const [form, setForm] = React.useState<MedicineDraft>({
    ...DEFAULT_DRAFT,
    ...initialData,
  });
  const [formPicked, setFormPicked] = React.useState(Boolean(initialData?.dosageForm));
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const activeForm = formPicked
    ? (form.dosageForm ?? "tablet")
    : inferDosageForm(form.name, form.unit);

  const updateField = <K extends keyof MedicineDraft>(key: K, value: MedicineDraft[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        ...form,
        name: form.name.trim(),
        genericName: form.genericName.trim() || form.name.trim(),
        mainPurpose: form.mainPurpose.trim() || "Dùng theo chỉ dẫn ghi trên vỏ hộp thuốc",
        dosageForm: activeForm,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể lưu thuốc lên máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ApothecaryDialog
      open={open}
      onClose={onClose}
      title={mode === "edit" ? "Sửa thông tin thuốc" : "Thêm thuốc vào tủ"}
      description="Điền tên thuốc, dạng bào chế, số lượng tồn kho và hạn sử dụng."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errorMsg ? (
          <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2 text-[14px] font-medium text-[#8A1515]">
            {errorMsg}
          </div>
        ) : null}

        <DosageFormPicker
          value={activeForm}
          onSelect={(dosageForm) => {
            setFormPicked(true);
            updateField("dosageForm", dosageForm);
          }}
        />

        <FieldRow label="Tên thuốc *">
          <ApothecaryInput required value={form.name} onChange={(e) => updateField("name", e.target.value)} placeholder="Ví dụ: Panadol Extra 500mg" />
        </FieldRow>

        <FieldRow label="Công dụng chính *">
          <ApothecaryInput required value={form.mainPurpose} onChange={(e) => updateField("mainPurpose", e.target.value)} placeholder="Ví dụ: Giảm đau đầu và hạ sốt người lớn" />
        </FieldRow>

        <div className="grid grid-cols-2 gap-3">
          <FieldRow label="Số lượng còn">
            <ApothecaryInput type="number" min={0} step="0.5" value={form.quantity} onChange={(e) => updateField("quantity", Math.max(0, Number(e.target.value) || 0))} />
          </FieldRow>
          <FieldRow label="Đơn vị tính">
            <ApothecaryInput value={form.unit} onChange={(e) => updateField("unit", e.target.value)} placeholder="viên, gói, ml..." />
          </FieldRow>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FieldRow label="Hạn sử dụng">
            <ApothecaryInput type="date" value={form.expiryDate} onChange={(e) => updateField("expiryDate", e.target.value)} />
          </FieldRow>
          <FieldRow label="Vị trí cất giữ">
            <ApothecaryInput value={form.storageLocation} onChange={(e) => updateField("storageLocation", e.target.value)} placeholder="Ví dụ: Ngăn 2 - Giảm đau" />
          </FieldRow>
        </div>

        <FieldRow label="Ghi chú cách uống">
          <ApothecaryTextarea value={form.usageInstructions} onChange={(e) => updateField("usageInstructions", e.target.value)} placeholder="Ví dụ: Uống 1 viên sau ăn no..." />
        </FieldRow>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="min-h-[42px] rounded-xl px-4 text-[14px] font-semibold">
            Hủy
          </Button>
          <Button type="submit" disabled={saving} className="min-h-[42px] rounded-xl bg-[#1B4332] px-5 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]">
            {saving ? "Đang lưu..." : mode === "edit" ? "Lưu thay đổi" : "Lưu vào tủ"}
          </Button>
        </div>
      </form>
    </ApothecaryDialog>
  );
}
