"use client";

import * as React from "react";
import { inferDosageForm } from "@/components/illustrations/DosageFormSvg";
import type { MedicineDraft } from "@/components/shell/FamilyCareContext";
import { ApothecaryDialog } from "@/components/ui/apothecary-dialog";
import { ApothecaryInput, ApothecaryTextarea } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { computeDefaultMinStock, DOSAGE_STOCK_CONFIG, getStockGroup, parseVolumeMl } from "@/lib/apothecary/dosage-stock";
import type { DosageForm } from "@/types/medical";
import { DosageFormPicker } from "./DosageFormPicker";
import { DosageStockField } from "./DosageStockField";

const DEFAULT_DRAFT: MedicineDraft = {
  name: "", genericName: "", mainPurpose: "", category: "Giảm đau - Hạ sốt",
  dosageForm: "tablet", strength: "", quantity: 20, unit: "viên",
  minStockAlert: 5, expiryDate: "2027-06-30", storageLocation: "Tủ thuốc gia đình", usageInstructions: "",
};

function buildInitialForm(initialData?: Partial<MedicineDraft> | null): MedicineDraft {
  const form: DosageForm = initialData?.dosageForm
    ?? (initialData?.name || initialData?.unit ? inferDosageForm(initialData?.name ?? "", initialData?.unit ?? "") : "tablet");
  const cfg = DOSAGE_STOCK_CONFIG[form];
  const parsedVol = parseVolumeMl(initialData?.strength);
  let quantity = cfg.defaultQuantity;
  if (initialData?.quantity !== undefined) {
    quantity = form === "syrup" && initialData.unit?.trim().toLowerCase() !== "ml"
      ? (parsedVol ?? (initialData.quantity >= 25 ? initialData.quantity : cfg.defaultQuantity))
      : initialData.quantity;
  } else if (form === "syrup" && parsedVol !== null) {
    quantity = parsedVol;
  }
  const minStockAlert = initialData?.minStockAlert ?? computeDefaultMinStock(form, quantity, parsedVol ?? undefined);
  return { ...DEFAULT_DRAFT, ...initialData, dosageForm: form, unit: cfg.unit, quantity, minStockAlert };
}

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
  existingMedicineNames?: string[];
  mode: "add" | "edit";
  onSave: (values: MedicineDraft) => Promise<void>;
}

/** Hộp thoại thêm hoặc chỉnh sửa thuốc lưu trực tiếp lên Supabase kèm cảnh báo uống chung thuốc. */
export function MedicineFormModal({ open, onClose, initialData, existingMedicineNames = [], mode, onSave }: MedicineFormModalProps) {
  const [form, setForm] = React.useState<MedicineDraft>(() => buildInitialForm(initialData));
  const [formPicked, setFormPicked] = React.useState(Boolean(initialData?.dosageForm));
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [ddiWarning, setDdiWarning] = React.useState<string | null>(null);

  const initialGroup = getStockGroup(form.dosageForm ?? "tablet");
  const qtyCacheRef = React.useRef({
    pill: initialGroup === "pill" ? form.quantity : DOSAGE_STOCK_CONFIG.tablet.defaultQuantity,
    sachet: initialGroup === "sachet" ? form.quantity : DOSAGE_STOCK_CONFIG.sachet.defaultQuantity,
    syrup: initialGroup === "syrup" ? form.quantity : (parseVolumeMl(initialData?.strength) ?? DOSAGE_STOCK_CONFIG.syrup.defaultQuantity),
  });

  React.useEffect(() => {
    const candidate = form.name.trim();
    const timer = setTimeout(async () => {
      if (!open || mode === "edit" || candidate.length < 3 || existingMedicineNames.length === 0) {
        setDdiWarning(null);
        return;
      }
      try {
        const res = await fetch("/api/ml/predict-ddi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ drugs: [candidate, ...existingMedicineNames.slice(0, 12)] }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          duplicate_alerts?: { warning_vi: string }[];
          ddi_alerts?: { drug_a: string; drug_b: string; severity_vi: string; mechanism_vi: string }[];
        };
        if (data.duplicate_alerts?.length) setDdiWarning(data.duplicate_alerts[0].warning_vi);
        else if (data.ddi_alerts?.length) {
          const a = data.ddi_alerts[0];
          setDdiWarning(`Cảnh báo uống chung thuốc (${a.severity_vi}): ${a.drug_a} + ${a.drug_b} — ${a.mechanism_vi}`);
        } else setDdiWarning(null);
      } catch {
        // Bỏ qua nếu FastAPI chưa bật
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [form.name, mode, open, existingMedicineNames]);

  const activeForm: DosageForm = form.dosageForm ?? "tablet";
  const switchFormPreservingCache = (prev: MedicineDraft, nextForm: DosageForm, nextName?: string): MedicineDraft => {
    const curForm = prev.dosageForm ?? "tablet";
    const curGroup = getStockGroup(curForm);
    const nextGroup = getStockGroup(nextForm);
    qtyCacheRef.current[curGroup] = prev.quantity;
    const nextQty =
      curGroup === nextGroup
        ? nextForm === "capsule"
          ? Math.round(prev.quantity)
          : prev.quantity
        : qtyCacheRef.current[nextGroup];
    return {
      ...prev,
      ...(nextName !== undefined ? { name: nextName } : {}),
      dosageForm: nextForm,
      unit: DOSAGE_STOCK_CONFIG[nextForm].unit,
      quantity: nextQty,
      minStockAlert: computeDefaultMinStock(nextForm, nextQty, parseVolumeMl(prev.strength) ?? undefined),
    };
  };

  const handleNameChange = (nextName: string) => {
    setForm((prev) => {
      if (formPicked || mode !== "add") return { ...prev, name: nextName };
      const inferred = inferDosageForm(nextName, "");
      if (inferred === (prev.dosageForm ?? "tablet")) return { ...prev, name: nextName };
      return switchFormPreservingCache(prev, inferred, nextName);
    });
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
        unit: DOSAGE_STOCK_CONFIG[activeForm].unit,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể lưu thuốc lên máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ApothecaryDialog open={open} onClose={onClose} title={mode === "edit" ? "Sửa thông tin thuốc" : "Thêm thuốc vào tủ"} description="Điền tên thuốc, dạng bào chế, số lượng tồn kho và hạn sử dụng.">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errorMsg ? <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2 text-[14px] font-medium text-[#8A1515]">{errorMsg}</div> : null}
        {ddiWarning ? <div role="alert" className="rounded-xl border-l-4 border-l-[#C85A32] bg-[#FBF0EA] px-3.5 py-2.5 text-[13px] font-semibold text-[#9A3D1C]">{ddiWarning}</div> : null}
        <DosageFormPicker value={activeForm} onSelect={(nextForm) => { setFormPicked(true); setForm((prev) => switchFormPreservingCache(prev, nextForm)); }} />
        <FieldRow label="Tên thuốc *">
          <ApothecaryInput required value={form.name} onChange={(e) => handleNameChange(e.target.value)} placeholder="Ví dụ: Panadol Extra 500mg" />
        </FieldRow>
        <FieldRow label="Công dụng chính *">
          <ApothecaryInput required value={form.mainPurpose} onChange={(e) => setForm((p) => ({ ...p, mainPurpose: e.target.value }))} placeholder="Ví dụ: Giảm đau đầu và hạ sốt người lớn" />
        </FieldRow>
        <DosageStockField key={activeForm} dosageForm={activeForm} quantity={form.quantity} minStockAlert={form.minStockAlert} strength={form.strength} onChange={(next) => { qtyCacheRef.current[getStockGroup(activeForm)] = next.quantity; setForm((p) => ({ ...p, ...next })); }} />
        <div className="grid gap-3 sm:grid-cols-2">
          <FieldRow label="Hạn sử dụng"><ApothecaryInput type="date" value={form.expiryDate} onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))} /></FieldRow>
          <FieldRow label="Vị trí cất giữ"><ApothecaryInput value={form.storageLocation} onChange={(e) => setForm((p) => ({ ...p, storageLocation: e.target.value }))} placeholder="Ví dụ: Ngăn 2 - Giảm đau" /></FieldRow>
        </div>
        <FieldRow label="Ghi chú cách uống">
          <ApothecaryTextarea value={form.usageInstructions} onChange={(e) => setForm((p) => ({ ...p, usageInstructions: e.target.value }))} placeholder={DOSAGE_STOCK_CONFIG[activeForm].usagePlaceholder} />
        </FieldRow>
        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="min-h-[42px] rounded-xl px-4 text-[14px] font-semibold">Hủy</Button>
          <Button type="submit" disabled={saving} className="min-h-[42px] rounded-xl bg-[#1B4332] px-5 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]">{saving ? "Đang lưu..." : mode === "edit" ? "Lưu thay đổi" : "Lưu vào tủ"}</Button>
        </div>
      </form>
    </ApothecaryDialog>
  );
}
