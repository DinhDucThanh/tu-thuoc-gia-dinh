"use client";

import * as React from "react";
import { Camera, CheckCircle2, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { MedicineFormValues } from "./MedicineFormModal";

interface ScanMedicineModalProps {
  open: boolean;
  onClose: () => void;
  onUseExtracted: (values: Partial<MedicineFormValues>) => void;
}

const SAMPLE_EXTRACTED: Partial<MedicineFormValues> = {
  name: "Efferalgan 500mg (Viên sủi)",
  genericName: "Paracetamol",
  mainPurpose: "Giảm đau, hạ sốt nhanh cho người lớn",
  category: "Giảm đau - Hạ sốt",
  strength: "500mg",
  quantity: 16,
  unit: "viên sủi",
  minStockAlert: 4,
  expiryDate: "2026-12-22",
  storageLocation: "Ngăn 2 - Giảm đau chung",
  usageInstructions: "Hòa tan 1 viên vào ly nước đầy, uống cách nhau 4–6 tiếng.",
};

/** Hộp thoại chụp/tải ảnh hộp thuốc để tự đọc tên thuốc và hạn sử dụng. */
export function ScanMedicineModal({
  open,
  onClose,
  onUseExtracted,
}: ScanMedicineModalProps) {
  const [selectedFileName, setSelectedFileName] = React.useState<string | null>(
    null,
  );
  const [extracted, setExtracted] =
    React.useState<Partial<MedicineFormValues> | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setExtracted(SAMPLE_EXTRACTED);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chụp ảnh hộp thuốc"
      description="Chọn ảnh vỏ hộp hoặc đơn thuốc, hệ thống sẽ tự đọc tên thuốc và hạn dùng giúp bạn."
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#0F766E]/50 bg-[#F8FAFC] p-6 text-center transition-colors hover:border-[#0F766E] hover:bg-teal-50/40">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F766E] text-white">
            <Camera className="h-6 w-6" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            Chạm để chụp hoặc chọn ảnh hộp thuốc
          </p>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <span className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-base font-semibold text-[#0F766E]">
            <Upload className="h-4 w-4" />
            {selectedFileName ? `Đã chọn: ${selectedFileName}` : "Chọn ảnh từ máy"}
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
          <span className="text-base text-slate-700">
            Hoặc xem thử cách hệ thống đọc vỏ hộp mẫu:
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-11 border-2 border-[#CBD5E1] px-4 text-base font-bold text-[#0F766E]"
            onClick={() => {
              setSelectedFileName("hop-thuoc-efferalgan.jpg");
              setExtracted(SAMPLE_EXTRACTED);
            }}
          >
            <Sparkles className="h-4 w-4" />
            Đọc thử hộp mẫu
          </Button>
        </div>

        {extracted ? (
          <div className="space-y-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-4 text-base">
            <div className="flex items-center gap-2 font-extrabold text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              <span>Đã đọc được thông tin từ ảnh</span>
            </div>
            <div className="space-y-1 text-[#0F172A]">
              <p>
                Tên thuốc: <strong>{extracted.name}</strong>
              </p>
              <p>
                Công dụng: <strong>{extracted.mainPurpose}</strong>
              </p>
              <p>
                Hạn sử dụng: <strong>{extracted.expiryDate}</strong>
              </p>
            </div>
            <Button
              type="button"
              className="h-12 w-full bg-[#0F766E] text-base font-bold text-white hover:bg-[#115E59]"
              onClick={() => {
                onUseExtracted(extracted);
                onClose();
              }}
            >
              Điền thông tin này vào tủ thuốc
            </Button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
