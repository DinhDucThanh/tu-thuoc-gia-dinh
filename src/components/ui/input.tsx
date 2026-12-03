import * as React from "react";
import { cn } from "@/lib/utils";

/** Ô nhập liệu cỡ chữ 16px, viền rõ 1px, vùng chạm tối thiểu 48px. */
export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-12 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-base text-[#0F172A] placeholder:text-[#334155]/70 transition-colors focus-visible:border-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

/** Ô nhập văn bản nhiều dòng cỡ chữ 16px, dễ đọc. */
export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-24 w-full rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-base text-[#0F172A] placeholder:text-[#334155]/70 transition-colors focus-visible:border-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
