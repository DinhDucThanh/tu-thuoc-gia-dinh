import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tủ Thuốc Gia Đình — Nhắc uống thuốc & Dược sĩ gia đình",
  description:
    "Ứng dụng nhắc uống thuốc hằng ngày, quản lý tủ thuốc gia đình và hỏi đáp Dược sĩ rõ ràng, dễ đọc cho người lớn tuổi.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${plusJakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF9F6] font-sans text-base text-[#0F172A]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
