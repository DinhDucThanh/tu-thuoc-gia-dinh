import { ShieldCheck } from "lucide-react";
import { FamilyPortrait } from "@/components/illustrations/FamilyPortrait";

/** Cột giới thiệu phong cách Warm Editorial Apothecary cho màn hình Đăng nhập. */
export function AuthIntroPanel() {
  return (
    <div className="space-y-4 px-2 lg:col-span-5">
      <div className="inline-flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1B4332] text-[#FFFDF9] shadow-[0_10px_22px_-10px_rgba(20,40,29,0.5)]">
          <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
            <path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7V6Z" fill="#FFFDF9" />
            <circle cx="24" cy="8" r="3" fill="#C85A32" />
          </svg>
        </div>
        <span className="font-serif text-[24px] font-semibold text-[#14281D]">
          Tủ Thuốc Gia Đình
        </span>
      </div>

      <h1 className="font-serif text-[26px] font-semibold leading-snug text-[#14281D]">
        Chăm sóc tủ thuốc và lịch uống cho cả nhà
      </h1>
      <p className="text-[15px] leading-relaxed text-[#425449]">
        Lưu giữ hồ sơ dị ứng, nhắc giờ uống thuốc hằng ngày và trừ tồn kho tự động ngay trên tài khoản riêng của gia đình.
      </p>

      <div className="flex items-center gap-2 pt-1">
        {["member-minh", "member-lan", "member-thanh", "member-mai", "member-an"].map((id) => (
          <FamilyPortrait key={id} memberId={id} size="md" />
        ))}
      </div>

      <div className="inline-flex items-center gap-2 rounded-xl bg-[#EFECE4] px-3.5 py-2 text-[13px] font-medium text-[#14281D]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B4332]" />
        <span>Dữ liệu được bảo mật riêng tư theo từng tài khoản</span>
      </div>
    </div>
  );
}
