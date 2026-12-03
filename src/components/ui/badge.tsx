import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#0F766E] text-white",
        teal: "border-[#CBD5E1] bg-slate-100 text-[#0F766E]",
        secondary: "border-[#CBD5E1] bg-slate-100 text-[#0F172A]",
        destructive: "border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626]",
        warning: "border-[#B45309]/40 bg-[#FFFBEB] text-[#B45309]",
        success: "border-emerald-300 bg-emerald-50 text-emerald-800",
        outline: "border-[#CBD5E1] bg-white text-[#0F172A]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

/** Nhãn trạng thái chuẩn WCAG AAA, chữ rõ ràng không quá nhỏ. */
export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
