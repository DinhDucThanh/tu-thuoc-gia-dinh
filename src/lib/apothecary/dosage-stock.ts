import type { DosageForm } from "@/types/medical";

export const SYRUP_BOTTLE_CAPACITIES = [60, 100, 125, 150, 200] as const;

export const SYRUP_FILL_LEVELS = [
  { id: "full", label: "Đầy chai", ratio: 1 },
  { id: "three_quarters", label: "3/4 chai", ratio: 0.75 },
  { id: "half", label: "Nửa chai", ratio: 0.5 },
  { id: "quarter", label: "1/4 chai", ratio: 0.25 },
] as const;

export interface QuickDoseOption {
  label: string;
  amount: number;
}

export interface DosageStockConfig {
  unit: "viên" | "gói" | "ml";
  unitBadgeLabel: string;
  pickerHint: string;
  fieldLabel: string;
  defaultQuantity: number;
  defaultMinStock: number;
  step: number;
  allowHalf: boolean;
  quickQuantities: readonly number[];
  usagePlaceholder: string;
  defaultDoseAmount: number;
  quickDoses: readonly QuickDoseOption[];
}

export const DOSAGE_STOCK_CONFIG: Record<DosageForm, DosageStockConfig> = {
  tablet: {
    unit: "viên",
    unitBadgeLabel: "Đơn vị: viên",
    pickerHint: "Tính theo viên",
    fieldLabel: "Số viên nén còn trong tủ",
    defaultQuantity: 20,
    defaultMinStock: 5,
    step: 1,
    allowHalf: true,
    quickQuantities: [10, 20, 30, 60],
    usagePlaceholder: "Ví dụ: Uống 1 viên sau ăn no, có thể bẻ nửa theo vạch...",
    defaultDoseAmount: 1,
    quickDoses: [
      { label: "½ viên", amount: 0.5 },
      { label: "1 viên", amount: 1 },
      { label: "2 viên", amount: 2 },
    ],
  },
  capsule: {
    unit: "viên",
    unitBadgeLabel: "Đơn vị: viên",
    pickerHint: "Tính theo viên",
    fieldLabel: "Số viên nang còn trong tủ",
    defaultQuantity: 20,
    defaultMinStock: 5,
    step: 1,
    allowHalf: false,
    quickQuantities: [10, 20, 30, 60],
    usagePlaceholder: "Ví dụ: Nuốt nguyên viên với nhiều nước, không bẻ vỏ nang...",
    defaultDoseAmount: 1,
    quickDoses: [
      { label: "1 viên", amount: 1 },
      { label: "2 viên", amount: 2 },
    ],
  },
  sachet: {
    unit: "gói",
    unitBadgeLabel: "Đơn vị: gói",
    pickerHint: "Tính theo gói",
    fieldLabel: "Số gói bột còn trong tủ",
    defaultQuantity: 10,
    defaultMinStock: 4,
    step: 1,
    allowHalf: false,
    quickQuantities: [5, 10, 12, 20],
    usagePlaceholder: "Ví dụ: Hòa tan 1 gói với 50–100 ml nước ấm, khuấy đều rồi uống...",
    defaultDoseAmount: 1,
    quickDoses: [
      { label: "½ gói", amount: 0.5 },
      { label: "1 gói", amount: 1 },
      { label: "2 gói", amount: 2 },
    ],
  },
  syrup: {
    unit: "ml",
    unitBadgeLabel: "Đơn vị: ml",
    pickerHint: "Tính theo ml · quy đổi thìa",
    fieldLabel: "Lượng siro còn trong chai",
    defaultQuantity: 125,
    defaultMinStock: 25,
    step: 5,
    allowHalf: false,
    quickQuantities: SYRUP_BOTTLE_CAPACITIES,
    usagePlaceholder: "Ví dụ: Lắc đều chai trước khi dùng, uống 10 ml (2 thìa) mỗi lần...",
    defaultDoseAmount: 10,
    quickDoses: [
      { label: "5 ml (1 thìa)", amount: 5 },
      { label: "10 ml (2 thìa)", amount: 10 },
      { label: "15 ml (3 thìa)", amount: 15 },
    ],
  },
};

export function getStockGroup(form: DosageForm): "pill" | "sachet" | "syrup" {
  if (form === "sachet") return "sachet";
  if (form === "syrup") return "syrup";
  return "pill";
}

/** Trích dung tích chai (20–500 ml) từ chuỗi hàm lượng hoặc tên thuốc, bỏ qua nồng độ kiểu /10ml. */
export function parseVolumeMl(text?: string | null): number | null {
  if (!text) return null;
  for (const m of text.matchAll(/\b(\d{2,3})\s*ml\b/gi)) {
    const idx = m.index ?? 0;
    const prefix = text.slice(0, idx).trimEnd();
    if (prefix.endsWith("/")) continue;
    const val = Number(m[1]);
    if (val >= 20 && val <= 500) return val;
  }
  return null;
}

/** Suy dung tích chai chuẩn (ml) từ hàm lượng hoặc số lượng hiện có. */
export function inferBottleCapacity(strength?: string | null, quantity?: number): number {
  const fromStrength = parseVolumeMl(strength);
  if (fromStrength !== null) return fromStrength;
  if (!quantity || quantity <= 0) return 125;
  if (quantity > 200) return 200;
  return SYRUP_BOTTLE_CAPACITIES.find((cap) => cap >= quantity) ?? 125;
}

export function roundSyrupMl(capacity: number, ratio: number): number {
  return Math.max(5, Math.round((capacity * ratio) / 5) * 5);
}

export function computeDefaultMinStock(
  form: DosageForm,
  quantity: number,
  bottleCapacity?: number,
): number {
  if (form === "syrup") {
    const refCap = bottleCapacity ?? Math.max(quantity, 100);
    return Math.max(15, Math.round((refCap * 0.2) / 5) * 5);
  }
  return DOSAGE_STOCK_CONFIG[form].defaultMinStock;
}

export function formatQuantityValue(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Quy đổi thể tích ml sang số thìa cà phê (5 ml) và số lần uống tham khảo (15 ml). */
export function formatSyrupSpoonSummary(ml: number, bottleCapacity?: number): string {
  if (ml <= 0) return "Đã hết siro trong chai";
  const spoons = formatQuantityValue(ml / 5);
  const base =
    ml < 15
      ? `≈ ${spoons} thìa cà phê (5 ml)`
      : `≈ ${spoons} thìa cà phê (5 ml) · ~${Math.round(ml / 15)} lần uống (15 ml)`;
  if (bottleCapacity && bottleCapacity > 0 && ml > bottleCapacity) {
    return `${base} · ≈ ${formatQuantityValue(ml / bottleCapacity)} chai ${bottleCapacity} ml`;
  }
  return base;
}

export function formatCardStockExtra(
  form: DosageForm,
  quantity: number,
  unit: string,
): string | null {
  if (form !== "syrup" || unit.trim().toLowerCase() !== "ml" || quantity <= 0) {
    return null;
  }
  return `≈ ${formatQuantityValue(quantity / 5)} thìa`;
}

export function getCardStockReferenceMax(
  form: DosageForm,
  quantity: number,
  minStockAlert: number,
  strength?: string,
): number {
  if (form === "syrup") {
    return Math.max(quantity, inferBottleCapacity(strength, quantity), minStockAlert * 4, 1);
  }
  return Math.max(quantity, minStockAlert * 4, 1);
}

export function formatDoseTextWithHint(amount: number, unit: string): string {
  const formatted = formatQuantityValue(amount);
  const normalizedUnit = unit.trim().toLowerCase();
  if (normalizedUnit === "ml" && amount >= 5) {
    return `${formatted} ml (≈ ${formatQuantityValue(amount / 5)} thìa)`;
  }
  return `${formatted} ${unit}`;
}
