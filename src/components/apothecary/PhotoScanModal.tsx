"use client";

import * as React from "react";
import { Camera, CheckCircle2, Sparkles, Upload } from "lucide-react";
import {
  DosageFormSvg,
  inferDosageForm,
} from "@/components/illustrations/DosageFormSvg";
import type { MedicineDraft } from "@/components/shell/FamilyCareContext";
import { ApothecaryDialog } from "@/components/ui/apothecary-dialog";
import { Button } from "@/components/ui/button";
import { formatDateVN } from "@/lib/mock-data/medicines-data";

interface PhotoScanModalProps {
  open: boolean;
  onClose: () => void;
  onUseExtracted: (values: Partial<MedicineDraft>) => void;
}

const SAMPLE_SCAN_RESULT: Partial<MedicineDraft> = {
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

/** Hộp thoại chụp ảnh vỏ hộp thuốc để trích xuất nhanh thông tin. */
export function PhotoScanModal({
  open,
  onClose,
  onUseExtracted,
}: PhotoScanModalProps) {
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<Partial<MedicineDraft> | null>(
    null,
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(SAMPLE_SCAN_RESULT);
  };

  return (
    <ApothecaryDialog
      open={open}
      onClose={onClose}
      title="Chụp ảnh hộp thuốc"
      description="Chọn ảnh vỏ hộp hoặc đơn thuốc để điền sẵn tên thuốc và hạn dùng."
    >
      <div className="space-y-3.5">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[18px] border-2 border-dashed border-[#C85A32]/50 bg-[#FBF0EA]/60 p-5 text-center transition-colors hover:bg-[#FBF0EA]">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C85A32] text-[#FFFDF9]">
            <Camera className="h-5 w-5" />
          </div>
          <p className="font-serif text-[17px] font-semibold text-[#14281D]">
            Chạm để chụp hoặc chọn ảnh hộp thuốc
          </p>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <span className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#FFFDF9] px-4 py-1.5 text-[14px] font-semibold text-[#9A3D1C] shadow-xs">
            <Upload className="h-4 w-4" />
            {fileName ? `Đã chọn: ${fileName}` : "Chọn ảnh từ máy"}
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-[#EFECE4]/80 p-3.5">
          <span className="text-[14px] text-[#425449]">
            Hoặc dùng hộp thuốc mẫu để xem thử:
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-[40px] rounded-xl bg-[#FFFDF9] px-3.5 text-[14px] font-semibold text-[#14281D]"
            onClick={() => {
              setFileName("hop-thuoc-efferalgan.jpg");
              setResult(SAMPLE_SCAN_RESULT);
            }}
          >
            <Sparkles className="h-4 w-4 text-[#C85A32]" />
            Đọc thử mẫu
          </Button>
        </div>

        {result ? (
          <div className="space-y-3 rounded-[18px] border-l-4 border-l-[#1B4332] bg-[#E6EFE9] p-4 text-[14px]">
            <div className="flex items-center gap-2.5">
              <DosageFormSvg
                form={inferDosageForm(result.name ?? "", result.unit ?? "")}
                size="sm"
              />
              <div className="flex items-center gap-2 font-bold text-[#14281D]">
                <CheckCircle2 className="h-4 w-4 text-[#1B4332]" />
                <span>Đã đọc thông tin từ ảnh</span>
              </div>
            </div>
            <div className="space-y-1 text-[#14281D]">
              <p>
                Tên thuốc: <strong>{result.name}</strong>
              </p>
              <p>
                Công dụng: <strong>{result.mainPurpose}</strong>
              </p>
              <p>
                Hạn sử dụng:{" "}
                <strong>
                  {result.expiryDate ? formatDateVN(result.expiryDate) : ""}
                </strong>
              </p>
            </div>
            <Button
              type="button"
              className="h-11 min-h-[44px] w-full rounded-xl bg-[#1B4332] text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
              onClick={() => {
                onUseExtracted(result);
                onClose();
              }}
            >
              Điền thông tin này vào tủ thuốc
            </Button>
          </div>
        ) : null}
      </div>
    </ApothecaryDialog>
  );
}
