import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { SupabaseStatusBadge } from "@/components/SupabaseStatusBadge";
import { ThesisShowcaseView } from "@/components/academic/ThesisShowcaseView";

export const metadata: Metadata = {
  title: "Góc Chuyên Gia & Báo Cáo AI — Tủ Thuốc Gia Đình",
  description:
    "Kiểm thử tìm kiếm Hybrid Search pgvector + tsvector, điểm RRF và bảng chỉ số hiệu năng 4 mô hình Machine Learning.",
};

function SupabaseStatusFallback() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-[#EFECE4] px-3.5 py-1.5 text-[13px] font-semibold text-[#425449]">
      <Loader2 className="h-4 w-4 animate-spin text-[#1B4332]" />
      <span>Đang kiểm tra kết nối Supabase...</span>
    </div>
  );
}

export default function KnowledgePage() {
  return (
    <ThesisShowcaseView
      dbStatusSlot={
        <Suspense fallback={<SupabaseStatusFallback />}>
          <SupabaseStatusBadge />
        </Suspense>
      }
    />
  );
}
