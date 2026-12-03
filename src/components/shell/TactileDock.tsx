"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

/** Thanh điều hướng nổi xúc giác: dọc bên trái trên máy tính, viên nang đáy màn hình trên di động. */
export function TactileDock() {
  const pathname = usePathname();

  return (
    <>
      <aside
        aria-label="Điều hướng chính"
        className="fixed left-4 top-1/2 z-40 hidden w-[72px] -translate-y-1/2 flex-col gap-1.5 rounded-[22px] bg-[#FFFDF9]/95 p-1.5 shadow-[0_14px_34px_-14px_rgba(20,40,29,0.18)] ring-1 ring-[#14281D]/[0.06] backdrop-blur-md lg:flex"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActiveRoute(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[16px] px-1 py-1.5 text-center transition-all",
                active
                  ? "bg-[#14281D] text-[#FFFDF9] shadow-[0_8px_18px_-8px_rgba(20,40,29,0.55)]"
                  : "text-[#425449] hover:bg-[#EFECE4] hover:text-[#14281D]",
              )}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#C85A32]"
                />
              ) : null}
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="text-[11px] leading-tight font-semibold">
                {item.label}
              </span>
            </Link>
          );
        })}
      </aside>

      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-3 bottom-3 z-40 mx-auto grid max-w-md grid-cols-4 gap-1 rounded-[22px] bg-[#14281D]/95 p-1 shadow-[0_14px_36px_-12px_rgba(20,40,29,0.45)] backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActiveRoute(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-[16px] px-1 text-center transition-all",
                active
                  ? "bg-[#FFFDF9] text-[#14281D] shadow-sm"
                  : "text-[#EAE4D8] hover:text-[#FFFDF9]",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate text-[11px] font-semibold">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
