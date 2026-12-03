import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { SupabaseStatusBadge } from "@/components/SupabaseStatusBadge";
import { KnowledgeWorkspace } from "@/components/knowledge/KnowledgeWorkspace";

export const metadata: Metadata = {
  title: "Góc Chuyên Gia & Báo Cáo AI — Tủ Thuốc Gia Đình",
  description:
    "Kiểm thử tìm kiếm Hybrid Search pgvector + tsvector, điểm RRF và bảng chỉ số hiệu năng 4 mô hình Machine Learning.",
};

function SupabaseStatusFallback() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-slate-700">
      <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
      <span>Đang kiểm tra kết nối Supabase...</span>
    </div>
  );
}

export default function KnowledgePage() {
  return (
    <KnowledgeWorkspace
      dbStatusSlot={
        <Suspense fallback={<SupabaseStatusFallback />}>
          <SupabaseStatusBadge />
        </Suspense>
      }
    />
  );
}
