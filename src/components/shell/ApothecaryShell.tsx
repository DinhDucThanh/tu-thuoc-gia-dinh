"use client";

import { usePathname } from "next/navigation";
import { ContextualHeader } from "./ContextualHeader";
import { FamilyCareProvider } from "./FamilyCareContext";
import { TactileDock } from "./TactileDock";

interface ApothecaryShellProps {
  children: React.ReactNode;
}

/** Khung kiến trúc không gian Apothecary ấm áp; ẩn khung điều hướng trên /login và /print-summary. */
export function ApothecaryShell({ children }: ApothecaryShellProps) {
  const pathname = usePathname();

  if (pathname.startsWith("/login")) {
    return <>{children}</>;
  }

  if (pathname.startsWith("/print-summary")) {
    return (
      <FamilyCareProvider>
        <div className="min-h-screen bg-[#F7F5F0] print:bg-white">{children}</div>
      </FamilyCareProvider>
    );
  }

  return (
    <FamilyCareProvider>
      <div className="min-h-screen">
        <TactileDock />
        <div className="lg:pl-[92px]">
          <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-5">
            <ContextualHeader />
            <main className="mt-4 lg:mt-5">{children}</main>
          </div>
        </div>
      </div>
    </FamilyCareProvider>
  );
}
