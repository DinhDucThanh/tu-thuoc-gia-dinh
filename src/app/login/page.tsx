import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";

export const metadata: Metadata = {
  title: "Đăng nhập — Tủ Thuốc Gia Đình",
  description:
    "Đăng nhập hoặc đăng ký tài khoản gia đình để đồng bộ tủ thuốc, hồ sơ sức khỏe và lịch uống thuốc.",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <Suspense
        fallback={
          <div className="surface-apothecary rounded-[22px] p-6 text-[15px] font-semibold text-[#425449]">
            Đang mở trang đăng nhập...
          </div>
        }
      >
        <AuthCard />
      </Suspense>
    </main>
  );
}
