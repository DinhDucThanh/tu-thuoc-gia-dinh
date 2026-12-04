import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintableHealthSheet } from "@/components/consult/PrintableHealthSheet";

export const metadata: Metadata = {
  title: "Phiếu tóm tắt thuốc & dị ứng (A4) — Tủ Thuốc Gia Đình",
  description: "Bảng tổng hợp thuốc đang dùng, lịch uống và tiền sử dị ứng để mang theo khi đi khám bác sĩ.",
};

export default function PrintSummaryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl p-6 text-[15px] font-semibold text-[#425449]">
          Đang chuẩn bị phiếu tóm tắt...
        </div>
      }
    >
      <PrintableHealthSheet />
    </Suspense>
  );
}
