import type { Metadata } from "next";
import { Suspense } from "react";
import { FamilyConsultWorkspace } from "@/components/family/FamilyConsultWorkspace";

export const metadata: Metadata = {
  title: "Hỏi Dược sĩ AI & Hồ sơ sức khỏe — Tủ Thuốc Gia Đình",
  description:
    "Tra cứu cách dùng thuốc an toàn cho từng thành viên theo tiền sử dị ứng, bệnh nền và thói quen uống thuốc.",
};

export default function FamilyPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-6 text-base font-semibold text-slate-700">
          Đang mở khung tư vấn Dược sĩ AI...
        </div>
      }
    >
      <FamilyConsultWorkspace />
    </Suspense>
  );
}
