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
  category: "Giảm đau - Hạ sốt",
  strength: "",
  quantity: 10,
  unit: "viên",
  minStockAlert: 5,
  expiryDate: "2027-06-30",
  storageLocation: "Ngăn 1 - Tủ thuốc phòng khách",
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
      <label className="mb-1 block text-xs font-medium text-slate-700">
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

/** Hộp thoại thêm mới hoặc chỉnh sửa thông tin thuốc trong tủ. */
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
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "edit" ? "Cập nhật thông tin thuốc" : "Thêm thuốc vào tủ"}
      description="Điền đầy đủ hoạt chất và hạn sử dụng để AI kiểm tra tương tác DDI chính xác."
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Tên thuốc *">
            <Input
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Ví dụ: Panadol Extra 500mg"
            />
          </FormField>
          <FormField label="Hoạt chất chính *">
            <Input
              required
              value={form.genericName}
              onChange={(e) => updateField("genericName", e.target.value)}
              placeholder="Ví dụ: Paracetamol + Caffeine"
            />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Nhóm thuốc">
            <Input
              value={form.category}
              onChange={(e) => updateField("category", e.target.value)}
              placeholder="Giảm đau - Hạ sốt"
            />
          </FormField>
          <FormField label="Hàm lượng">
            <Input
              value={form.strength}
              onChange={(e) => updateField("strength", e.target.value)}
              placeholder="500mg"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <FormField label="Số lượng">
            <Input
              type="number"
              min={0}
              value={form.quantity}
              onChange={(e) => updateField("quantity", Number(e.target.value) || 0)}
            />
          </FormField>
          <FormField label="Đơn vị">
            <Input
              value={form.unit}
              onChange={(e) => updateField("unit", e.target.value)}
              placeholder="viên"
            />
          </FormField>
          <FormField label="Cảnh báo hết">
            <Input
              type="number"
              min={0}
              value={form.minStockAlert}
              onChange={(e) =>
                updateField("minStockAlert", Number(e.target.value) || 0)
              }
            />
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Hạn sử dụng (YYYY-MM-DD)">
            <Input
              type="date"
              value={form.expiryDate}
              onChange={(e) => updateField("expiryDate", e.target.value)}
            />
          </FormField>
          <FormField label="Vị trí lưu trữ">
            <Input
              value={form.storageLocation}
              onChange={(e) => updateField("storageLocation", e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Hướng dẫn sử dụng & Lưu ý">
          <Textarea
            value={form.usageInstructions}
            onChange={(e) => updateField("usageInstructions", e.target.value)}
            placeholder="Cách dùng, liều lượng hoặc chống chỉ định..."
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" className="bg-teal-600 text-white hover:bg-teal-700">
            {mode === "edit" ? "Lưu thay đổi" : "Thêm vào tủ thuốc"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
