import { Suspense } from "react";
import { Loader2, Pill } from "lucide-react";
import { SupabaseStatusBadge } from "@/components/SupabaseStatusBadge";

function StatusSkeleton() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-4 py-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>Đang kiểm tra kết nối Supabase...</span>
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-background px-6 py-16">
      <div className="flex w-full max-w-xl flex-col items-center gap-6 rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Pill className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Tủ Thuốc Gia Đình
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Hệ thống quản lý tủ thuốc, lịch nhắc uống thuốc và trợ lý tra cứu
            dược lý thông minh cho gia đình.
          </p>
        </div>

        <Suspense fallback={<StatusSkeleton />}>
          <SupabaseStatusBadge />
        </Suspense>
      </div>
    </main>
  );
}
