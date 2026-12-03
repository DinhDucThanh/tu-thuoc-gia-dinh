"use client";

import * as React from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getDaysUntilExpiry,
  INITIAL_DDI_ALERTS,
  INITIAL_MEDICINES,
} from "@/lib/mock-data/medicines-data";
import type { Medicine } from "@/types/medical";
import { DrugConflictBanner } from "./DrugConflictBanner";
import { ExpiryWarningBanner } from "./ExpiryWarningBanner";
import { MedicineCard } from "./MedicineCard";
import {
  MedicineFormModal,
  type MedicineFormValues,
} from "./MedicineFormModal";
import {
  MedicinesFilterBar,
  type MedicineFilterMode,
} from "./MedicinesFilterBar";
import { ScanMedicineModal } from "./ScanMedicineModal";

/** Màn hình Tủ thuốc gia đình (/medicines) chuẩn clinical-elderly-ui. */
export function MedicinesWorkspace() {
  const [medicines, setMedicines] = React.useState<Medicine[]>(INITIAL_MEDICINES);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<MedicineFilterMode>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [scanOpen, setScanOpen] = React.useState(false);
  const [editingMedicine, setEditingMedicine] = React.useState<Medicine | null>(
    null,
  );
  const [prefillData, setPrefillData] =
    React.useState<Partial<MedicineFormValues> | null>(null);
  const idCounterRef = React.useRef(100);

  const expiringMedicines = medicines.filter(
    (m) => getDaysUntilExpiry(m.expiryDate) <= 30,
  );

  const activeConflicts = INITIAL_DDI_ALERTS.filter((alert) => {
    const names = medicines.map((m) => m.name.toLowerCase());
    const hasA = names.some((n) =>
      n.includes(alert.drugA.split(" ")[0].toLowerCase()),
    );
    const hasB = names.some((n) =>
      n.includes(alert.drugB.split(" ")[0].toLowerCase()),
    );
    return hasA && hasB;
  });

  const filteredMedicines = medicines.filter((med) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      med.name.toLowerCase().includes(q) ||
      med.mainPurpose.toLowerCase().includes(q) ||
      med.genericName.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (filter === "expiring") return getDaysUntilExpiry(med.expiryDate) <= 30;
    if (filter === "low_stock") return med.quantity <= med.minStockAlert;
    return true;
  });

  const handleSaveMedicine = (values: MedicineFormValues) => {
    if (editingMedicine) {
      setMedicines((prev) =>
        prev.map((m) =>
          m.id === editingMedicine.id ? { ...values, id: m.id } : m,
        ),
      );
      setEditingMedicine(null);
      return;
    }
    const nextSeq = idCounterRef.current + 1;
    idCounterRef.current = nextSeq;
    setMedicines((prev) => [
      { ...values, id: `med-custom-${nextSeq}` },
      ...prev,
    ]);
    setPrefillData(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[#0F172A] sm:text-[30px]">
            Tủ thuốc gia đình
          </h1>
          <p className="mt-1 text-base text-[#334155]">
            Hiện có <strong className="text-[#0F172A]">{medicines.length} loại thuốc</strong> trong tủ nhà mình.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-12 min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white px-5 text-base font-bold text-[#0F766E] shadow-sm hover:border-[#0F766E] hover:bg-slate-50"
            onClick={() => setScanOpen(true)}
          >
            <Camera className="h-5 w-5" />
            Chụp ảnh hộp thuốc
          </Button>
          <Button
            type="button"
            className="h-12 min-h-[48px] rounded-xl bg-[#0F766E] px-5 text-base font-bold text-white shadow-sm hover:bg-[#115E59]"
            onClick={() => {
              setEditingMedicine(null);
              setPrefillData(null);
              setFormOpen(true);
            }}
          >
            + Thêm thuốc
          </Button>
        </div>
      </div>

      <DrugConflictBanner alerts={activeConflicts} />

      <ExpiryWarningBanner
        expiringMedicines={expiringMedicines}
        isFilteringExpiring={filter === "expiring"}
        onToggleFilter={() =>
          setFilter((curr) => (curr === "expiring" ? "all" : "expiring"))
        }
      />

      <MedicinesFilterBar
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
