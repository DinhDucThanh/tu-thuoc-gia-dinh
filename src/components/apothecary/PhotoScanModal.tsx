"use client";

import * as React from "react";
import { AlertCircle, BookPlus, Camera, CheckCircle2, Loader2, Sparkles, Upload } from "lucide-react";
import { DosageFormSvg, getDosageFormLabel, inferDosageForm } from "@/components/illustrations/DosageFormSvg";
import type { MedicineDraft } from "@/components/shell/FamilyCareContext";
import { ApothecaryDialog } from "@/components/ui/apothecary-dialog";
import { Button } from "@/components/ui/button";
import { formatDateVN } from "@/lib/mock-data/medicines-data";

interface PhotoScanModalProps {
  open: boolean;
  onClose: () => void;
  onUseExtracted: (values: Partial<MedicineDraft>) => void;
}

interface ScanApiResponse {
  ocr_lines?: string[];
  extracted?: Partial<MedicineDraft>;
  confidence?: number;
  error?: string;
}

/** Hộp thoại quét ảnh vỏ hộp/toa thuốc bằng RapidOCR cục bộ và lưu vào kho tra cứu gia đình. */
export function PhotoScanModal({ open, onClose, onUseExtracted }: PhotoScanModalProps) {
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [scanning, setScanning] = React.useState(false);
  const [savingDoc, setSavingDoc] = React.useState(false);
  const [savedDocMsg, setSavedDocMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [confidence, setConfidence] = React.useState<number>(0);
  const [ocrLines, setOcrLines] = React.useState<string[]>([]);
  const [result, setResult] = React.useState<Partial<MedicineDraft> | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setScanning(true);
    setErrorMsg(null);
    setSavedDocMsg(null);
    setOcrLines([]);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/scan-medicine", { method: "POST", body: formData });
      const data = (await res.json()) as ScanApiResponse;
      if (!res.ok || !data.extracted) {
        throw new Error(data.error ?? "Không nhận diện được thông tin thuốc từ ảnh.");
      }
      setResult(data.extracted);
      setConfidence(Math.round(data.confidence ?? 0));
      setOcrLines(data.ocr_lines ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không kết nối được máy chủ quét ảnh cục bộ.");
    } finally {
      setScanning(false);
    }
  };

  const handleSaveToKnowledge = async () => {
    if (!result || savingDoc) return;
    setSavingDoc(true);
    setErrorMsg(null);
    setSavedDocMsg(null);
    const docTitle = result.name?.trim() || "Tài liệu thuốc gia đình";
    const docBody = [
      result.genericName ? `Hoạt chất: ${result.genericName}${result.strength ? ` (${result.strength})` : ""}.` : "",
      result.mainPurpose ? `Công dụng: ${result.mainPurpose}.` : "",
      result.usageInstructions ? `Cách dùng: ${result.usageInstructions}.` : "",
      result.expiryDate ? `Hạn sử dụng ghi trên vỏ: ${formatDateVN(result.expiryDate)}.` : "",
      ocrLines.length > 0 ? `Nội dung chữ đọc được từ ảnh hộp/toa thuốc: ${ocrLines.join(" · ")}.` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const res = await fetch("/api/rag/ingest-user-doc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: docTitle, content: docBody, source: "Ảnh vỏ hộp / đơn thuốc của gia đình" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Không lưu được nội dung vào kho tra cứu.");
      setSavedDocMsg("Đã lưu vào kho tra cứu AI của gia đình");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không lưu được nội dung quét.");
    } finally {
      setSavingDoc(false);
    }
  };

  const ocrSnippet = ocrLines.slice(0, 4).join(" · ");
  const detectedForm = result
    ? (result.dosageForm ?? inferDosageForm(result.name ?? "", result.unit ?? ""))
    : "tablet";

  return (
    <ApothecaryDialog
      open={open}
      onClose={onClose}
      title="Quét ảnh hộp thuốc / tờ hướng dẫn"
      description="Nhận diện tên thuốc, hoạt chất và hạn dùng ngay trên máy mà không cần API key bên ngoài."
    >
      <div className="space-y-3.5">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[18px] border-2 border-dashed border-[#C85A32]/50 bg-[#FBF0EA]/60 p-5 text-center transition-colors hover:bg-[#FBF0EA]">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFFDF9] text-[#C85A32] shadow-xs">
            {scanning ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
          </div>
          <div>
            <p className="text-[15px] font-bold text-[#14281D]">
              {scanning ? "Đang quét chữ trên ảnh thuốc..." : fileName ? `Đã chọn: ${fileName}` : "Bấm để chụp hoặc chọn ảnh vỏ thuốc / đơn thuốc"}
            </p>
            <p className="mt-0.5 text-[13px] text-[#425449]">
              Đối chiếu trực tiếp với 7.875 thuốc Cục QLD &amp; danh mục tủ thuốc VN
            </p>
          </div>
          <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FFFDF9] px-3.5 text-[13px] font-bold text-[#9A3D1C] shadow-xs">
            <Upload className="h-4 w-4" />
            Chọn ảnh từ máy
          </span>
          <input type="file" accept="image/*" disabled={scanning} onChange={handleFileChange} className="sr-only" />
        </label>

        {errorMsg ? (
          <div role="alert" className="flex items-start gap-2 rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] p-3 text-[13px] text-[#8A1515]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {result ? (
          <div className="surface-apothecary space-y-2.5 rounded-[18px] p-4">
            <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-[#1B4332]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#C85A32]" />
                Kết quả nhận diện &amp; chuẩn hóa thuốc VN
              </span>
              {confidence > 0 ? <span className="rounded-full bg-[#E6EFE9] px-2.5 py-0.5 font-mono text-[12px]">Khớp {confidence}%</span> : null}
            </div>

            {ocrSnippet ? <p className="rounded-lg bg-[#F7F5F0] px-2.5 py-1.5 font-mono text-[12px] text-[#425449]">Chữ đọc được: {ocrSnippet}</p> : null}

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F7F5F0]">
                <DosageFormSvg form={detectedForm} size="md" />
              </div>
              <div>
                <p className="font-serif text-[17px] font-semibold text-[#14281D]">{result.name || "Chưa nhận diện rõ tên thuốc"}</p>
                <p className="text-[13px] text-[#425449]">
                  Hoạt chất: <strong className="text-[#14281D]">{result.genericName || "Cần bổ sung tay"}</strong>
                  {result.strength ? ` · ${result.strength}` : ""}
                  {result.expiryDate ? ` · HSD: ${formatDateVN(result.expiryDate)}` : ""}
                </p>
                <p className="mt-0.5 text-[12px] font-semibold text-[#1B4332]">
                  {getDosageFormLabel(detectedForm)}
                  {result.quantity && result.unit ? ` · Gợi ý ${result.quantity} ${result.unit}` : ""}
                </p>
              </div>
            </div>

            {savedDocMsg ? (
              <div role="status" className="rounded-xl bg-[#E6EFE9] px-3 py-2 text-[13px] font-semibold text-[#1B4332]">
                {savedDocMsg}
              </div>
            ) : null}

            <div className="space-y-2">
              <Button
                type="button"
                onClick={() => {
                  onUseExtracted(result);
                  onClose();
                }}
                className="h-11 min-h-[44px] w-full rounded-xl bg-[#1B4332] text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Dùng thông tin này &amp; kiểm tra kỵ thuốc
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={savingDoc}
                onClick={() => void handleSaveToKnowledge()}
                className="min-h-[40px] w-full rounded-xl border-[#1B4332]/25 bg-[#F7F5F0] text-[13px] font-semibold text-[#1B4332] hover:bg-[#E6EFE9]"
              >
                <BookPlus className="h-4 w-4" />
                {savingDoc ? "Đang lưu vào kho tra cứu..." : "Lưu nội dung quét vào kho tra cứu AI"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </ApothecaryDialog>
  );
}
