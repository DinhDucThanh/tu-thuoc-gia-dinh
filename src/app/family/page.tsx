import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsultStudioView } from "@/components/consult/ConsultStudioView";

export const metadata: Metadata = {
  title: "Hỏi Dược sĩ & Sức khỏe gia đình — Tủ Thuốc Gia Đình",
  description:
    "Tra cứu cách dùng thuốc an toàn cho từng thành viên theo tiền sử dị ứng, bệnh nền và thói quen uống thuốc.",
};

export default function FamilyPage() {
  return (
    <Suspense
      fallback={
        <div className="surface-apothecary rounded-[20px] p-5 text-[15px] font-semibold text-[#425449]">
          Đang mở không gian tư vấn Dược sĩ...
        </div>
      }
    >
      <ConsultStudioView />
    </Suspense>
  );
}
