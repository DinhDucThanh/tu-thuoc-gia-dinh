import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Lora } from "next/font/google";
import { ApothecaryShell } from "@/components/shell/ApothecaryShell";
import "./globals.css";

const lora = Lora({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tủ Thuốc Gia Đình — Chăm sóc & Nhắc thuốc mỗi ngày",
  description:
    "Không gian nhắc uống thuốc, quản lý tủ thuốc gia đình và tư vấn Dược sĩ ấm áp, rõ ràng cho mọi thế hệ.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${lora.variable} ${beVietnamPro.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans text-[15px] leading-[1.55] text-[#14281D]">
        <ApothecaryShell>{children}</ApothecaryShell>
      </body>
    </html>
  );
}
