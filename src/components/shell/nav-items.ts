import type { LucideIcon } from "lucide-react";
import {
  CalendarHeart,
  FlaskConical,
  MessageCircleHeart,
  Pill,
} from "lucide-react";

export interface NavItem {
  href: "/" | "/medicines" | "/family" | "/knowledge";
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

/** 4 lộ trình chính của ứng dụng với nhãn tiếng Việt súc tích. */
export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Hôm nay",
    shortLabel: "Hôm nay",
    icon: CalendarHeart,
  },
  {
    href: "/medicines",
    label: "Tủ thuốc",
    shortLabel: "Tủ thuốc",
    icon: Pill,
  },
  {
    href: "/family",
    label: "Dược sĩ",
    shortLabel: "Dược sĩ",
    icon: MessageCircleHeart,
  },
  {
    href: "/knowledge",
    label: "Chuyên gia",
    shortLabel: "Chuyên gia",
    icon: FlaskConical,
  },
];
