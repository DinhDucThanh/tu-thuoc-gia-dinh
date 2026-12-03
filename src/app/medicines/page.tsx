import type { Metadata } from "next";
import { ApothecaryCabinetView } from "@/components/apothecary/ApothecaryCabinetView";

export const metadata: Metadata = {
  title: "Tủ thuốc gia đình — Chăm sóc & Theo dõi tủ thuốc",
  description:
    "Quản lý tủ thuốc gia đình trực quan, theo dõi tồn kho, hạn sử dụng và cảnh báo tương tác thuốc bằng tiếng Việt dễ hiểu.",
};

export default function MedicinesPage() {
  return <ApothecaryCabinetView />;
}
