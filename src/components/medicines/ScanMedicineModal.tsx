"use client";

import * as React from "react";
import { Camera, CheckCircle2, Sparkles, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { MedicineFormValues } from "./MedicineFormModal";

interface ScanMedicineModalProps {
  open: boolean;
  onClose: () => void;
  onUseExtracted: (values: Partial<MedicineFormValues>) => void;
}

const SAMPLE_EXTRACTED: Partial<MedicineFormValues> = {
  name: "Efferalgan 500mg (Sủi)",
  genericName: "Paracetamol",
  category: "Giảm đau - Hạ sốt",
  strength: "500mg",
  quantity: 16,
  unit: "viên sủi",
  minStockAlert: 4,
  expiryDate: "2026-12-22",
  storageLocation: "Ngăn 2 - Giảm đau chung",
  usageInstructions:
    "Hòa tan 1 viên vào ly nước đầy, uống cách nhau tối thiểu 4–6 giờ. Thận trọng với người kiêng muối.",
};

/** Hộp thoại quét vỏ hộp / toa thuốc bằng Gemini Vision (bản xem trước UI). */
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
      title="Quét ảnh vỏ hộp / toa thuốc bằng Gemini Vision"
      description="Tải ảnh vỏ thuốc hoặc đơn thuốc để AI tự trích xuất tên thuốc, hoạt chất và hạn sử dụng."
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/40 p-6 text-center transition-colors hover:border-teal-400 hover:bg-teal-50">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Camera className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Chọn ảnh vỏ hộp hoặc toa thuốc
          </p>
          <p className="text-xs text-slate-500">
            Hỗ trợ PNG, JPG, WEBP · Gemini 2.5 Flash Vision
          </p>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-700">
            <Upload className="h-3.5 w-3.5" />
            {selectedFileName ? `Đã chọn: ${selectedFileName}` : "Tải ảnh lên"}
          </span>
        </label>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <span className="text-xs text-slate-600">
            Chưa có ảnh sẵn? Thử trích xuất mẫu ngay:
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedFileName("mau-efferalgan-500mg.jpg");
              setExtracted(SAMPLE_EXTRACTED);
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Mô phỏng quét AI
          </Button>
        </div>

        {extracted ? (
          <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Kết quả trích xuất từ ảnh
              </span>
              <Badge variant="success">Độ tin cậy 96%</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-slate-700">
              <div>
                <span className="text-slate-500">Tên thuốc: </span>
                <strong>{extracted.name}</strong>
              </div>
              <div>
                <span className="text-slate-500">Hoạt chất: </span>
                <strong>{extracted.genericName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Hàm lượng: </span>
                <strong>{extracted.strength}</strong>
              </div>
              <div>
                <span className="text-slate-500">Hạn sử dụng: </span>
                <strong>{extracted.expiryDate}</strong>
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <Button
                type="button"
                className="bg-teal-600 text-white hover:bg-teal-700"
                onClick={() => {
                  onUseExtracted(extracted);
                  onClose();
                }}
              >
                Điền vào biểu mẫu thêm thuốc
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
