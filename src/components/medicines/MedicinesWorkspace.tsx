"use client";

import * as React from "react";
import { Camera, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getDaysUntilExpiry,
  INITIAL_DDI_ALERTS,
  INITIAL_MEDICINES,
} from "@/lib/mock-data/medicines-data";
import type { Medicine } from "@/types/medical";
import { DdiAlertPanel } from "./DdiAlertPanel";
import { MedicineCard } from "./MedicineCard";
import {
  MedicineFormModal,
  type MedicineFormValues,
} from "./MedicineFormModal";
import {
  MedicinesFilterBar,
  type MedicineFilterMode,
} from "./MedicinesFilterBar";
import { MedicinesSummary } from "./MedicinesSummary";
import { ScanMedicineModal } from "./ScanMedicineModal";

/** Màn hình Tủ thuốc thông minh (/medicines). */
export function MedicinesWorkspace() {
  const [medicines, setMedicines] = React.useState<Medicine[]>(INITIAL_MEDICINES);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<MedicineFilterMode>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [scanOpen, setScanOpen] = React.useState(false);
  const [editingMedicine, setEditingMedicine] = React.useState<Medicine | null>(null);
  const [prefillData, setPrefillData] =
    React.useState<Partial<MedicineFormValues> | null>(null);
  const [lastScannedLabel, setLastScannedLabel] = React.useState(
    "Đã đối chiếu tự động",
  );
  const idCounterRef = React.useRef(100);

  const expiringMedicines = medicines.filter(
    (m) => getDaysUntilExpiry(m.expiryDate) <= 30,
  );
  const lowStockCount = medicines.filter(
    (m) => m.quantity <= m.minStockAlert,
  ).length;

  const activeDdiAlerts = INITIAL_DDI_ALERTS.filter((alert) => {
    const names = medicines.map((m) => m.name.toLowerCase());
    const hasA = names.some((n) => n.includes(alert.drugA.split(" ")[0].toLowerCase()));
    const hasB = names.some((n) => n.includes(alert.drugB.split(" ")[0].toLowerCase()));
    return hasA && hasB;
  });

  const filteredMedicines = medicines.filter((med) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      med.name.toLowerCase().includes(q) ||
      med.genericName.toLowerCase().includes(q) ||
      med.category.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (filter === "expiring") return getDaysUntilExpiry(med.expiryDate) <= 30;
    if (filter === "low_stock") return med.quantity <= med.minStockAlert;
    return true;
  });

  const handleSaveMedicine = (values: MedicineFormValues) => {
    if (editingMedicine) {
      setMedicines((prev) =>
        prev.map((m) => (m.id === editingMedicine.id ? { ...values, id: m.id } : m)),
      );
      setEditingMedicine(null);
      return;
    }
    const nextSeq = idCounterRef.current + 1;
    idCounterRef.current = nextSeq;
    setMedicines((prev) => [{ ...values, id: `med-custom-${nextSeq}` }, ...prev]);
    setPrefillData(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tủ thuốc thông minh
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Quét vỏ hộp bằng Gemini Vision, theo dõi hạn dùng và sàng lọc tương tác thuốc (DDI).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100"
            onClick={() => setScanOpen(true)}
          >
            <Camera className="h-4 w-4 text-teal-600" />
            Quét ảnh thuốc bằng AI
          </Button>
          <Button
            type="button"
            className="h-10 rounded-xl bg-teal-600 px-4 text-white hover:bg-teal-700"
            onClick={() => {
              setEditingMedicine(null);
              setPrefillData(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Thêm thuốc
          </Button>
        </div>
      </div>

      <MedicinesSummary
        totalCount={medicines.length}
        expiringMedicines={expiringMedicines}
        lowStockCount={lowStockCount}
        ddiCount={activeDdiAlerts.length}
        isFilteringExpiring={filter === "expiring"}
        onToggleExpiringFilter={() =>
          setFilter((curr) => (curr === "expiring" ? "all" : "expiring"))
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <MedicinesFilterBar
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredMedicines.map((med) => (
              <MedicineCard
                key={med.id}
                medicine={med}
                onEdit={(item) => {
                  setEditingMedicine(item);
                  setPrefillData(null);
                  setFormOpen(true);
                }}
                onDelete={(id) =>
                  setMedicines((prev) => prev.filter((item) => item.id !== id))
                }
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-1">
          <DdiAlertPanel
            alerts={activeDdiAlerts}
            lastScannedLabel={lastScannedLabel}
            onRescan={() => {
              const now = new Date();
              const clock = `${String(now.getHours()).padStart(2, "0")}:${String(
                now.getMinutes(),
              ).padStart(2, "0")}`;
              setLastScannedLabel(`Đã quét chéo DDI lúc ${clock}`);
            }}
          />
        </div>
      </div>

      <MedicineFormModal
        key={editingMedicine?.id ?? (prefillData ? "scan-prefill" : "new-med")}
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingMedicine(null);
        }}
        mode={editingMedicine ? "edit" : "add"}
        initialData={editingMedicine ?? prefillData}
        onSave={handleSaveMedicine}
      />

      <ScanMedicineModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onUseExtracted={(extracted) => {
          setEditingMedicine(null);
          setPrefillData(extracted);
          setFormOpen(true);
        }}
      />
    </div>
  );
}
