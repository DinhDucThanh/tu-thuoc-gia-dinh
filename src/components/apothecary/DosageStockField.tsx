"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import {
  computeDefaultMinStock,
  DOSAGE_STOCK_CONFIG,
  formatQuantityValue,
  formatSyrupSpoonSummary,
  inferBottleCapacity,
  roundSyrupMl,
  SYRUP_BOTTLE_CAPACITIES,
  SYRUP_FILL_LEVELS,
} from "@/lib/apothecary/dosage-stock";
import { cn } from "@/lib/utils";
import type { DosageForm } from "@/types/medical";

interface DosageStockFieldProps {
  dosageForm: DosageForm;
  quantity: number;
  minStockAlert: number;
  strength?: string;
  onChange: (next: { quantity: number; unit: string; minStockAlert: number }) => void;
}

function SyrupBottleGauge({ quantity, capacity }: { quantity: number; capacity: number }) {
  const clipId = React.useId();
  const safeCap = Math.max(capacity, 1);
  const ratio = Math.min(1, Math.max(0, quantity / safeCap));
  const fillPercent = Math.round(ratio * 100);
  const liquidHeight = ratio > 0 ? Math.max(4, Math.round(ratio * 46)) : 0;
  const liquidY = 66 - liquidHeight;

  return (
    <div className="flex shrink-0 flex-col items-center rounded-xl bg-[#FFFDF9] px-2.5 py-2 shadow-xs">
      <svg viewBox="0 0 56 74" className="h-16 w-12" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M22 11h12l6 8v44a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5V19l6-8Z" />
          </clipPath>
        </defs>
        <rect x="20" y="3" width="16" height="8" rx="2.5" fill="#1B4332" stroke="#14281D" strokeWidth="1.8" />
        <path d="M22 11h12l6 8v44a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5V19l6-8Z" fill="#EFECE4" />
        <g clipPath={`url(#${clipId})`}>
          {liquidHeight > 0 ? (
            <>
              <rect x="14" y={liquidY} width="28" height={liquidHeight + 4} fill="#C85A32" opacity="0.88" className="transition-all duration-200" />
              <line x1="16" y1={liquidY} x2="40" y2={liquidY} stroke="#9A3D1C" strokeWidth="1.5" />
            </>
          ) : null}
        </g>
        <path d="M22 11h12l6 8v44a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5V19l6-8Z" fill="none" stroke="#14281D" strokeWidth="2" strokeLinejoin="round" />
        <line x1="33" y1="32" x2="38" y2="32" stroke="#14281D" strokeWidth="1.4" opacity="0.55" />
        <line x1="31" y1="43" x2="38" y2="43" stroke="#14281D" strokeWidth="1.6" opacity="0.65" />
        <line x1="33" y1="54" x2="38" y2="54" stroke="#14281D" strokeWidth="1.4" opacity="0.55" />
      </svg>
      <span className="mt-0.5 text-[11px] font-bold tabular-nums text-[#9A3D1C]">
        {quantity > safeCap ? `${formatQuantityValue(quantity / safeCap)} chai` : `${fillPercent}%`}
      </span>
    </div>
  );
}

/** Ô nhập số lượng tồn kho chuyên biệt theo dạng bào chế (viên, gói, hoặc ml siro kèm mực chai & quy đổi thìa). */
export function DosageStockField({ dosageForm, quantity, minStockAlert, strength, onChange }: DosageStockFieldProps) {
  const cfg = DOSAGE_STOCK_CONFIG[dosageForm];
  const isSyrup = dosageForm === "syrup";
  const [bottleCapacity, setBottleCapacity] = React.useState(() => inferBottleCapacity(strength, quantity));
  const [editingValue, setEditingValue] = React.useState<string | null>(null);

  const commitQuantity = (nextQty: number, nextCap: number = bottleCapacity) => {
    const clean = Math.max(0, Math.round(nextQty * 10) / 10);
    const nextMin = isSyrup ? computeDefaultMinStock("syrup", clean, nextCap) : minStockAlert || cfg.defaultMinStock;
    setEditingValue(null);
    onChange({ quantity: clean, unit: cfg.unit, minStockAlert: nextMin });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const normalized = e.target.value.replace(",", ".");
    const pattern = cfg.allowHalf ? /^\d*(?:\.\d?)?$/ : /^\d*$/;
    if (!pattern.test(normalized)) return;
    setEditingValue(normalized);
    if (normalized === "" || normalized.endsWith(".")) return;
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed)) {
      const clean = Math.max(0, parsed);
      const nextMin = isSyrup ? computeDefaultMinStock("syrup", clean, bottleCapacity) : minStockAlert || cfg.defaultMinStock;
      onChange({ quantity: clean, unit: cfg.unit, minStockAlert: nextMin });
    }
  };

  const handleInputBlur = () => {
    if (editingValue === null) return;
    const parsed = Math.max(0, Number(editingValue) || 0);
    commitQuantity(cfg.allowHalf ? Math.round(parsed * 2) / 2 : Math.round(parsed));
  };

  const pillHint =
    dosageForm === "tablet" && quantity >= 10
      ? `≈ ${formatQuantityValue(quantity / 10)} vỉ (10 viên/vỉ) · `
      : dosageForm === "capsule"
        ? "Nuốt nguyên viên, không bẻ vỏ · "
        : dosageForm === "sachet"
          ? "Tính theo từng gói pha uống · "
          : "";

  const displayValue = editingValue ?? formatQuantityValue(quantity);

  return (
    <div className="space-y-3 rounded-xl border border-[#E3DDD2] bg-[#F7F5F0]/80 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[14px] font-semibold text-[#14281D]">{cfg.fieldLabel}</label>
        <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-bold", isSyrup ? "bg-[#FBF0EA] text-[#9A3D1C]" : "bg-[#E6EFE9] text-[#1B4332]")}>
          {cfg.unitBadgeLabel}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {isSyrup ? <SyrupBottleGauge quantity={quantity} capacity={bottleCapacity} /> : null}
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => commitQuantity(Math.max(0, quantity - cfg.step))} aria-label={`Giảm ${cfg.step} ${cfg.unit}`} className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-0.5 rounded-xl border border-[#E3DDD2] bg-[#FFFDF9] px-2 text-[13px] font-bold text-[#14281D] hover:bg-[#EFECE4]">
              <Minus className="h-4 w-4" />{isSyrup ? "5" : ""}
            </button>
            <div className="relative flex-1">
              <input
                type="text"
                inputMode={cfg.allowHalf ? "decimal" : "numeric"}
                value={displayValue}
                onFocus={() => setEditingValue(formatQuantityValue(quantity))}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                aria-label={cfg.fieldLabel}
                className="min-h-[44px] w-full rounded-xl border border-[#E3DDD2] bg-[#FFFDF9] pl-3 pr-12 text-center text-[18px] font-bold tabular-nums text-[#14281D] focus-visible:border-[#C85A32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32]/30"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#425449]">{cfg.unit}</span>
            </div>
            <button type="button" onClick={() => commitQuantity(quantity + cfg.step)} aria-label={`Tăng ${cfg.step} ${cfg.unit}`} className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-0.5 rounded-xl border border-[#E3DDD2] bg-[#FFFDF9] px-2 text-[13px] font-bold text-[#14281D] hover:bg-[#EFECE4]">
              <Plus className="h-4 w-4" />{isSyrup ? "5" : ""}
            </button>
          </div>
          {isSyrup ? <p className="text-[13px] font-medium text-[#1B4332]">{formatSyrupSpoonSummary(quantity, bottleCapacity)}</p> : null}
        </div>
      </div>

      {isSyrup ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] font-semibold text-[#425449]">Dung tích chai:</span>
            {SYRUP_BOTTLE_CAPACITIES.map((cap) => (
              <button key={cap} type="button" onClick={() => { setBottleCapacity(cap); commitQuantity(cap, cap); }} className={cn("min-h-[34px] rounded-lg px-2.5 text-[12px] font-bold transition-colors", bottleCapacity === cap ? "bg-[#14281D] text-[#FFFDF9]" : "bg-[#FFFDF9] text-[#425449] hover:bg-[#EFECE4]")}>
                {cap} ml
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] font-semibold text-[#425449]">Mức còn:</span>
            {SYRUP_FILL_LEVELS.map((lvl) => {
              const target = roundSyrupMl(bottleCapacity, lvl.ratio);
              const active = Math.abs(quantity - target) < 0.01;
              return (
                <button key={lvl.id} type="button" onClick={() => commitQuantity(target)} className={cn("min-h-[34px] rounded-lg px-2.5 text-[12px] font-bold transition-colors", active ? "bg-[#C85A32] text-[#FFFDF9]" : "bg-[#FFFDF9] text-[#425449] hover:bg-[#EFECE4]")}>
                  {lvl.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[12px] font-semibold text-[#425449]">Chọn nhanh:</span>
          {cfg.quickQuantities.map((qty) => (
            <button key={qty} type="button" onClick={() => commitQuantity(qty)} className={cn("min-h-[34px] rounded-lg px-2.5 text-[12px] font-bold tabular-nums transition-colors", quantity === qty ? "bg-[#14281D] text-[#FFFDF9]" : "bg-[#FFFDF9] text-[#425449] hover:bg-[#EFECE4]")}>
              {qty} {cfg.unit}
            </button>
          ))}
        </div>
      )}

      <p className="text-[12px] text-[#425449]">
        {isSyrup
          ? `Đơn vị ml giúp tự trừ kho đúng liều khi uống · Nhắc mua thêm khi còn ≤ ${minStockAlert} ml`
          : `${pillHint}Nhắc mua thêm khi còn ≤ ${minStockAlert || cfg.defaultMinStock} ${cfg.unit}`}
      </p>
    </div>
  );
}
