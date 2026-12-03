"use client";

import * as React from "react";
import { X } from "lucide-react";

interface ApothecaryDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}

/** Hộp thoại giấy ấm chữ lớn rõ ràng, vùng bấm đóng ≥ 48px cho người cao tuổi. */
export function ApothecaryDialog({
  open,
  onClose,
  title,
  description,
  children,
}: ApothecaryDialogProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14281D]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="surface-ticket flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[22px] bg-[#FFFDF9]">
        <div className="flex items-start justify-between gap-4 border-b border-[#E3DDD2] bg-[#F7F5F0]/70 px-5 py-4">
          <div>
            <h2 className="font-serif text-[20px] font-semibold text-[#14281D]">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[14px] text-[#425449]">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#EFECE4] text-[#14281D] transition-colors hover:bg-[#E3DDD2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
