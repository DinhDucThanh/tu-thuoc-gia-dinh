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

/** Khung điều hướng độ tương phản cao, chữ to dễ bấm cho máy tính và điện thoại. */
export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-72 md:flex-col md:border-r md:border-[#CBD5E1] md:bg-white">
        <div className="flex items-center gap-3 border-b border-[#CBD5E1] px-5 py-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
            <HeartPulse className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold tracking-tight text-[#0F172A]">
              Tủ Thuốc Gia Đình
            </p>
            <p className="truncate text-sm font-medium text-[#0F766E]">
              Chăm sóc thuốc mỗi ngày
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-2 px-3.5 py-5" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3.5 rounded-xl border px-3.5 py-3.5 transition-colors",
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
                <div className="min-w-0">
                  <div className="truncate text-base font-bold">{item.label}</div>
                  <div
                    className={cn(
                      "truncate text-xs",
                      active ? "text-teal-50" : "text-slate-600",
                    )}
                  >
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="m-3.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F766E]">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span>Nhắc uống an toàn</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            Luôn kiểm tra dị ứng, hạn dùng và hỏi bác sĩ khi thấy dấu hiệu bất thường.
          </p>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#CBD5E1] bg-white px-4 md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
            <HeartPulse className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold text-[#0F172A]">
            Tủ Thuốc Gia Đình
          </span>
        </div>
      </header>

      <div className="flex min-h-screen flex-col md:pl-72">
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 md:px-8 md:py-8 md:pb-10">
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
                "flex flex-col items-center justify-center gap-1 px-1 text-xs font-bold transition-colors",
                active ? "text-[#0F766E]" : "text-slate-600 hover:text-[#0F172A]",
              )}
            >
              <Icon className="h-6 w-6" />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
