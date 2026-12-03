import type { Metadata } from "next";
import { MedicinesWorkspace } from "@/components/medicines/MedicinesWorkspace";

export const metadata: Metadata = {
  title: "Tủ thuốc gia đình — Tủ Thuốc Gia Đình",
  description:
    "Xem danh sách thuốc đang có trong tủ, kiểm tra số lượng, hạn sử dụng và cảnh báo uống chung thuốc.",
};

export default function MedicinesPage() {
  return <MedicinesWorkspace />;
}
