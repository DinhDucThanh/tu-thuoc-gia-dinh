"use client";

import { ContextualHeader } from "./ContextualHeader";
import { FamilyCareProvider } from "./FamilyCareContext";
import { TactileDock } from "./TactileDock";

interface ApothecaryShellProps {
  children: React.ReactNode;
}

/** Khung kiến trúc không gian Apothecary ấm áp, thay thế hoàn toàn navbar SaaS cũ. */
export function ApothecaryShell({ children }: ApothecaryShellProps) {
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
