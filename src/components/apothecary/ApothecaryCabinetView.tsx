"use client";

import * as React from "react";
import { Camera, Plus } from "lucide-react";
import {
  useFamilyCare,
  type MedicineDraft,
} from "@/components/shell/FamilyCareContext";
import { Button } from "@/components/ui/button";
import {
  getDaysUntilExpiry,
  INITIAL_DDI_ALERTS,
} from "@/lib/mock-data/medicines-data";
import type { Medicine } from "@/types/medical";
import { MedicineBottleCard } from "./MedicineBottleCard";
import { MedicineFormModal } from "./MedicineFormModal";
import { PhotoScanModal } from "./PhotoScanModal";
import { SafetyShelfBanner } from "./SafetyShelfBanner";
import { ShelfFilterBar, type ShelfFilter } from "./ShelfFilterBar";

/** Kệ thuốc gia đình trực quan, tách biệt hoàn toàn thuật ngữ kỹ thuật. */
export function ApothecaryCabinetView() {
  const { medicines, saveMedicine, deleteMedicine, selectedMember } =
    useFamilyCare();

  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<ShelfFilter>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [scanOpen, setScanOpen] = React.useState(false);
  const [editingMedicine, setEditingMedicine] =
    React.useState<Medicine | null>(null);
  const [prefillData, setPrefillData] =
    React.useState<Partial<MedicineDraft> | null>(null);

  const expiringMedicines = medicines.filter(
    (m) => getDaysUntilExpiry(m.expiryDate) <= 30,
  );
  const lowStockMedicines = medicines.filter(
    (m) => m.quantity <= m.minStockAlert,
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <h1 className="font-serif text-[24px] font-semibold tracking-tight text-[#14281D] sm:text-[26px]">
            Tủ thuốc gia đình
          </h1>
          <p className="mt-0.5 text-[14px] text-[#425449] sm:text-[15px]">
            Hiện có <strong className="text-[#14281D]">{medicines.length} loại thuốc</strong> đang sắp xếp trong tủ nhà mình.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            type="button"
            onClick={() => setScanOpen(true)}
            className="h-11 min-h-[44px] rounded-xl bg-[#C85A32] px-4 text-[14px] font-bold text-[#FFFDF9] shadow-[0_8px_18px_-8px_rgba(200,90,50,0.45)] hover:bg-[#AE4924]"
          >
            <Camera className="h-4 w-4" />
            Chụp ảnh hộp thuốc
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingMedicine(null);
              setPrefillData(null);
              setFormOpen(true);
            }}
            className="h-11 min-h-[44px] rounded-xl bg-[#1B4332] px-4 text-[14px] font-bold text-[#FFFDF9] shadow-[0_8px_18px_-8px_rgba(20,40,29,0.4)] hover:bg-[#14281D]"
          >
            <Plus className="h-4 w-4" />
            Thêm thuốc
          </Button>
        </div>
      </div>

      <SafetyShelfBanner
        alerts={activeConflicts}
        expiringMedicines={expiringMedicines}
        isFilteringExpiring={filter === "expiring"}
        onToggleExpiringFilter={() =>
          setFilter((curr) => (curr === "expiring" ? "all" : "expiring"))
        }
      />

      <ShelfFilterBar
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
        counts={{
          all: medicines.length,
          expiring: expiringMedicines.length,
          low_stock: lowStockMedicines.length,
        }}
      />

      {filteredMedicines.length === 0 ? (
        <div className="surface-apothecary rounded-[20px] p-6 text-center">
          <p className="font-serif text-[18px] font-semibold text-[#14281D]">
            Chưa tìm thấy thuốc phù hợp
          </p>
          <p className="mt-1 text-[14px] text-[#425449]">
            Thử xóa từ khóa tìm kiếm hoặc chọn nút Tất cả để xem toàn bộ tủ thuốc.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredMedicines.map((med) => (
            <MedicineBottleCard
              key={med.id}
              medicine={med}
              activeMember={selectedMember}
              onEdit={(item) => {
                setEditingMedicine(item);
                setPrefillData(null);
                setFormOpen(true);
              }}
              onDelete={deleteMedicine}
            />
          ))}
        </div>
      )}

      <MedicineFormModal
        key={editingMedicine?.id ?? (prefillData ? "scan-prefill" : "new-med")}
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingMedicine(null);
        }}
        mode={editingMedicine ? "edit" : "add"}
        initialData={editingMedicine ?? prefillData}
        onSave={(values) => {
          saveMedicine(values, editingMedicine?.id);
          setEditingMedicine(null);
          setPrefillData(null);
        }}
      />

      <PhotoScanModal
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
