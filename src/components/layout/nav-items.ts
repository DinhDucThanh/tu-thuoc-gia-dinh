import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  CalendarCheck2,
  MessageCircleHeart,
  Pill,
} from "lucide-react";

export interface NavItem {
  href: "/" | "/medicines" | "/family" | "/knowledge";
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}

/** Danh sách 4 màn hình chính với ngôn ngữ gần gũi, dễ hiểu cho mọi lứa tuổi. */
export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Hôm nay uống gì?",
    shortLabel: "Hôm nay",
    description: "Cữ thuốc & xác nhận đã uống",
    icon: CalendarCheck2,
  },
  {
    href: "/medicines",
    label: "Tủ thuốc gia đình",
    shortLabel: "Tủ thuốc",
    description: "Thuốc đang có & hạn dùng",
    icon: Pill,
  },
  {
    href: "/family",
    label: "Hỏi Dược sĩ & Hồ sơ",
    shortLabel: "Dược sĩ",
    description: "Tư vấn thuốc & sức khỏe",
    icon: MessageCircleHeart,
  },
  {
    href: "/knowledge",
    label: "Góc Chuyên Gia",
    shortLabel: "Chuyên gia",
    description: "Báo cáo & chỉ số đánh giá",
    icon: BarChart3,
  },
];
