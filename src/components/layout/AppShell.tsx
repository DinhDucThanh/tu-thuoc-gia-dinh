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

/** Khung điều hướng đáp ứng: Sidebar máy tính và Bottom Nav điện thoại. */
export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/40 via-white to-slate-50/50 text-slate-900">
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 lg:w-72 md:flex-col md:border-r md:border-teal-100 md:bg-white">
        <div className="flex items-center gap-3 border-b border-teal-100/80 px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-slate-900">
              Tủ Thuốc Gia Đình
            </p>
            <p className="truncate text-xs font-medium text-teal-700">
              Full Hybrid AI · Y tế số
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm transition-all",
                  active
                    ? "bg-teal-50 text-teal-800 font-semibold ring-1 ring-teal-200/80"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    active
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate">{item.label}</div>
                  <div className="truncate text-[11px] font-normal text-slate-500">
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            <span>4 ML Models + Hybrid RAG</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-teal-700/90">
            Ưu tiên an toàn y khoa: cảnh báo dị ứng, tương tác DDI và nhắc cữ uống thông minh.
          </p>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-teal-100 bg-white/95 px-4 backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
            <HeartPulse className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-slate-900">
            Tủ Thuốc Gia Đình
          </span>
        </div>
        <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-700">
          Hybrid AI
        </span>
      </header>

      <div className="flex min-h-screen flex-col md:pl-64 lg:pl-72">
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 md:px-8 md:py-7 md:pb-8">
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-4 border-t border-teal-100 bg-white/95 backdrop-blur md:hidden"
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
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                active ? "text-teal-700" : "text-slate-500 hover:text-slate-900",
              )}
            >
              <Icon className={cn("h-5 w-5", active && "text-teal-600")} />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
