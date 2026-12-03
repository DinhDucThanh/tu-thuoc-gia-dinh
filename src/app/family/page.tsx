import type { Metadata } from "next";
import { FamilyWorkspace } from "@/components/family/FamilyWorkspace";

export const metadata: Metadata = {
  title: "Hồ sơ gia đình & Lịch uống thuốc — Tủ Thuốc Gia Đình",
  description:
    "Quản lý hồ sơ dị ứng, bệnh nền, phân cụm hành vi ML #3 và theo dõi lịch uống thuốc kèm xác suất quên cữ ML #2.",
};

export default function FamilyPage() {
  return <FamilyWorkspace />;
}
