"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartPulse, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";

interface AppShellProps {
  children: React.ReactNode;
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

/** Khung điều hướng ấm áp, tương phản cao chuẩn clinical-elderly-ui. */
export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0F172A]">
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-[#CBD5E1] md:bg-white">
        <div className="flex items-center gap-3 border-b border-[#CBD5E1] px-4 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-[#0F172A]">
              Tủ Thuốc Gia Đình
            </p>
            <p className="truncate text-sm text-[#0F766E]">
              Chăm sóc mỗi ngày
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-2 px-3 py-4" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[48px] items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                  active
                    ? "border-[#0F766E] bg-[#0F766E] text-white"
                    : "border-transparent text-[#0F172A] hover:border-[#CBD5E1] hover:bg-slate-50",
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0",
                    active ? "text-white" : "text-[#0F766E]",
                  )}
                />
                <span className="truncate text-base font-semibold">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#CBD5E1] p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F766E]">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span>Nhắc uống an toàn</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-[#334155]">
            Luôn kiểm tra dị ứng, hạn dùng và hỏi bác sĩ khi có dấu hiệu bất thường.
          </p>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center gap-2.5 border-b border-[#CBD5E1] bg-white px-4 md:hidden">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
          <HeartPulse className="h-5 w-5" />
        </div>
        <span className="text-lg font-bold text-[#0F172A]">
          Tủ Thuốc Gia Đình
        </span>
      </header>

      <div className="flex min-h-screen flex-col md:pl-64">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 md:px-8 md:py-7 md:pb-10">
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid h-[72px] grid-cols-4 border-t border-[#CBD5E1] bg-white md:hidden"
        aria-label="Điều hướng di động"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-1 text-xs font-semibold transition-colors",
                active ? "text-[#0F766E]" : "text-[#334155] hover:text-[#0F172A]",
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
