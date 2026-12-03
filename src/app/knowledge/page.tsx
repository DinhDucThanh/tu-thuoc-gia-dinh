import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { SupabaseStatusBadge } from "@/components/SupabaseStatusBadge";
import { KnowledgeWorkspace } from "@/components/knowledge/KnowledgeWorkspace";

export const metadata: Metadata = {
  title: "Kho tri thức RAG & Bảng chỉ số AI — Tủ Thuốc Gia Đình",
  description:
    "Quản lý tài liệu dược lý drug_documents, kiểm thử Hybrid Search và xem hiệu năng 4 mô hình Machine Learning.",
};

function SupabaseStatusFallback() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white px-4 py-2 text-xs text-slate-500">
      <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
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
