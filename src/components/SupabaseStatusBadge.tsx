import { AlertCircle, CheckCircle2, Database } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const REQUIRED_TABLES = [
  "profiles",
  "family_members",
  "medicines",
  "schedules",
  "intake_logs",
  "drug_documents",
] as const;

interface ConnectionResult {
  connected: boolean;
  readyTables: number;
  errorMessage?: string;
}

async function checkSupabaseConnection(): Promise<ConnectionResult> {
  try {
    const supabase = await createClient();
    const results = await Promise.all(
      REQUIRED_TABLES.map((table) =>
        supabase.from(table).select("id", { count: "exact", head: true }),
      ),
    );

    const firstError = results.find((res) => res.error)?.error;
    if (firstError) {
      return {
        connected: false,
        readyTables: results.filter((res) => !res.error).length,
        errorMessage: firstError.message,
      };
    }

    return {
      connected: true,
      readyTables: REQUIRED_TABLES.length,
    };
  } catch (error) {
    return {
      connected: false,
      readyTables: 0,
      errorMessage:
        error instanceof Error ? error.message : "Không thể kết nối tới Supabase.",
    };
  }
}

/**
 * Hiển thị trạng thái kết nối thực tế tới Supabase và kiểm tra 6 bảng dữ liệu.
 */
export async function SupabaseStatusBadge() {
  const status = await checkSupabaseConnection();

  if (!status.connected) {
    return (
      <div className="inline-flex flex-col gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
        <div className="flex items-center gap-2 font-medium">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>Mất kết nối Supabase</span>
        </div>
        <p className="text-xs text-red-700 dark:text-red-300">
          {status.errorMessage ?? "Vui lòng kiểm tra cấu hình trong .env.local."}
        </p>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      <span>Đã kết nối Supabase</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
        <Database className="h-3 w-3" />
        {status.readyTables}/{REQUIRED_TABLES.length} bảng sẵn sàng
      </span>
    </div>
  );
}

