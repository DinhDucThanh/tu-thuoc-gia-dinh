import { connection } from "next/server";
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
        error instanceof Error
          ? error.message
          : "Không thể kết nối tới Supabase.",
    };
  }
}

/** Hiển thị trạng thái kết nối thực tế tới Supabase và 6 bảng dữ liệu. */
export async function SupabaseStatusBadge() {
  await connection();
  const status = await checkSupabaseConnection();

  if (!status.connected) {
    return (
      <div className="inline-flex flex-col gap-1 rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2.5 text-[13px] text-[#8A1515]">
        <div className="flex items-center gap-2 font-bold">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
          <span>Mất kết nối Supabase</span>
        </div>
        <p className="text-[12px]">
          {status.errorMessage ?? "Vui lòng kiểm tra cấu hình trong .env.local."}
        </p>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-[#E6EFE9] px-3.5 py-1.5 text-[13px] font-semibold text-[#14281D]">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B4332]" />
      <span>Đã kết nối Supabase</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFDF9] px-2 py-0.5 font-mono text-[12px] text-[#1B4332]">
        <Database className="h-3 w-3" />
        {status.readyTables}/{REQUIRED_TABLES.length} bảng sẵn sàng
      </span>
    </div>
  );
}
