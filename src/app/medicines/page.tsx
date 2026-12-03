import type { Metadata } from "next";
import { MedicinesWorkspace } from "@/components/medicines/MedicinesWorkspace";

export const metadata: Metadata = {
  title: "Tủ thuốc thông minh — Tủ Thuốc Gia Đình",
  description:
    "Quản lý danh mục thuốc, cảnh báo hạn dùng, quét ảnh bằng AI và phát hiện tương tác thuốc DDI.",
};

export default function MedicinesPage() {
  return <MedicinesWorkspace />;
}
