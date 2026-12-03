"use client";

import * as React from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}

/** Hộp thoại chuẩn y tế với viền 1px sắc nét và nút đóng vùng chạm ≥ 44px. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: ModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-lg">
        <div className="flex items-start justify-between gap-3 border-b border-[#CBD5E1] px-5 py-4">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">{title}</h2>
            {description ? (
              <p className="mt-1 text-base text-[#334155]">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] text-[#334155] transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}
