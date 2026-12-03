import * as React from "react";
import { cn } from "@/lib/utils";

/** Ô nhập liệu xúc giác: nền giấy lanh ấm, gọn gàng và dễ đọc trên màn hình PC. */
export const ApothecaryInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex min-h-[42px] w-full rounded-xl border border-[#E3DDD2] bg-[#EFECE4]/70 px-3.5 py-2 text-[14px] text-[#14281D] placeholder:text-[#425449]/70 transition-colors focus-visible:border-[#C85A32] focus-visible:bg-[#FFFDF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32]/30 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
ApothecaryInput.displayName = "ApothecaryInput";

/** Ô nhập ghi chú nhiều dòng cỡ chữ vừa mắt, rõ nét. */
export const ApothecaryTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-20 w-full rounded-xl border border-[#E3DDD2] bg-[#EFECE4]/70 px-3.5 py-2.5 text-[14px] text-[#14281D] placeholder:text-[#425449]/70 transition-colors focus-visible:border-[#C85A32] focus-visible:bg-[#FFFDF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32]/30 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
ApothecaryTextarea.displayName = "ApothecaryTextarea";
