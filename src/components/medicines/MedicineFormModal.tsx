"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { Medicine } from "@/types/medical";

export type MedicineFormValues = Omit<Medicine, "id">;

const EMPTY_FORM: MedicineFormValues = {
  name: "",
  genericName: "",
  mainPurpose: "",
  category: "Giảm đau - Hạ sốt",
  strength: "",
  quantity: 10,
  unit: "viên",
  minStockAlert: 5,
  expiryDate: "2027-06-30",
  storageLocation: "Tủ thuốc gia đình",
  usageInstructions: "",
};

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-base font-semibold text-[#0F172A]">
        {label}
      </label>
      {children}
    </div>
  );
}

interface MedicineFormModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: Partial<MedicineFormValues> | null;
  mode: "add" | "edit";
  onSave: (values: MedicineFormValues) => void;
}

/** Hộp thoại thêm hoặc sửa thuốc với chữ 16px rõ ràng. */
export function MedicineFormModal({
  open,
  onClose,
  initialData,
  mode,
  onSave,
}: MedicineFormModalProps) {
  const [form, setForm] = React.useState<MedicineFormValues>({
    ...EMPTY_FORM,
    ...initialData,
  });

  const updateField = <K extends keyof MedicineFormValues>(
    key: K,
    value: MedicineFormValues[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
      genericName: form.genericName.trim() || form.name.trim(),
      mainPurpose:
        form.mainPurpose.trim() || "Theo dõi sử dụng theo hướng dẫn trên hộp thuốc",
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "edit" ? "Sửa thông tin thuốc" : "Thêm thuốc mới vào tủ"}
      description="Điền tên thuốc, công dụng, số lượng và hạn sử dụng trên vỏ hộp."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Tên thuốc *">
          <Input
            required
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder="Ví dụ: Panadol Extra 500mg"
          />
        </FormField>

        <FormField label="Công dụng chính *">
          <Input
            required
            value={form.mainPurpose}
            onChange={(e) => updateField("mainPurpose", e.target.value)}
            placeholder="Ví dụ: Giảm đau đầu và hạ sốt cho người lớn"
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Số lượng còn">
            <Input
              type="number"
              min={0}
              value={form.quantity}
              onChange={(e) => updateField("quantity", Number(e.target.value) || 0)}
            />
          </FormField>
          <FormField label="Đơn vị tính">
            <Input
              value={form.unit}
              onChange={(e) => updateField("unit", e.target.value)}
              placeholder="viên, gói, lọ..."
            />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Hạn sử dụng">
            <Input
              type="date"
              value={form.expiryDate}
              onChange={(e) => updateField("expiryDate", e.target.value)}
            />
          </FormField>
          <FormField label="Thành phần chính (nếu biết)">
            <Input
              value={form.genericName}
              onChange={(e) => updateField("genericName", e.target.value)}
              placeholder="Ví dụ: Paracetamol"
            />
          </FormField>
        </div>

        <FormField label="Ghi chú cách uống">
          <Textarea
            value={form.usageInstructions}
            onChange={(e) => updateField("usageInstructions", e.target.value)}
            placeholder="Ví dụ: Uống 1 viên sau ăn no..."
          />
        </FormField>

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-[44px] px-4 text-base"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            className="min-h-[44px] bg-[#0F766E] px-5 text-base font-bold text-white hover:bg-[#115E59]"
          >
            {mode === "edit" ? "Lưu thay đổi" : "Lưu vào tủ thuốc"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
