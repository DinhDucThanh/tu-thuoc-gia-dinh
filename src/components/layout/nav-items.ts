import type { LucideIcon } from "lucide-react";
import { BrainCircuit, Pill, Sparkles, Users } from "lucide-react";

export interface NavItem {
  href: "/" | "/medicines" | "/family" | "/knowledge";
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}

/** Danh sách 4 màn hình AI-First chính của hệ thống. */
export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Trợ lý AI",
    shortLabel: "Trợ lý AI",
    description: "Hỏi đáp RAG & An toàn",
    icon: Sparkles,
  },
  {
    href: "/medicines",
    label: "Tủ thuốc",
    shortLabel: "Tủ thuốc",
    description: "Quét ảnh & Tương tác DDI",
    icon: Pill,
  },
  {
    href: "/family",
    label: "Gia đình & Lịch",
    shortLabel: "Gia đình",
    description: "Hồ sơ & Lịch uống thuốc",
    icon: Users,
  },
  {
    href: "/knowledge",
    label: "Kho tri thức AI",
    shortLabel: "Tri thức",
    description: "RAG & Chỉ số 4 ML",
    icon: BrainCircuit,
  },
];
