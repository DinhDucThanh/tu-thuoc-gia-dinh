"use client";

import * as React from "react";
import { Camera, Plus } from "lucide-react";
import { useFamilyCare, type MedicineDraft } from "@/components/shell/FamilyCareContext";
import { Button } from "@/components/ui/button";
import { useCabinetDdiAlerts } from "@/lib/ml/use-cabinet-ddi";
import { getDaysUntilExpiry } from "@/lib/mock-data/medicines-data";
import type { Medicine } from "@/types/medical";
import { MedicineBottleCard } from "./MedicineBottleCard";
import { MedicineFormModal } from "./MedicineFormModal";
import { PhotoScanModal } from "./PhotoScanModal";
import { SafetyShelfBanner } from "./SafetyShelfBanner";
import { ShelfFilterBar, type ShelfFilter } from "./ShelfFilterBar";

/** Kệ thuốc gia đình kết nối bảng medicines thật trên Supabase + kiểm tra tương tác thuốc. */
export function ApothecaryCabinetView() {
  const {
    medicines, loading, error, actionError, todayIso,
    saveMedicine, deleteMedicine, selectedMember,
  } = useFamilyCare();

  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<ShelfFilter>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [scanOpen, setScanOpen] = React.useState(false);
  const [editingMedicine, setEditingMedicine] = React.useState<Medicine | null>(null);
  const [prefillData, setPrefillData] = React.useState<Partial<MedicineDraft> | null>(null);

  const isExpiring = (m: Medicine) =>
    Boolean(m.expiryDate) && getDaysUntilExpiry(m.expiryDate, todayIso) <= 30;
  const expiringMedicines = medicines.filter(isExpiring);
  const lowStockMedicines = medicines.filter((m) => m.quantity <= m.minStockAlert);
  const activeConflicts = useCabinetDdiAlerts(medicines, selectedMember);

  const filteredMedicines = medicines.filter((med) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      med.name.toLowerCase().includes(q) ||
      med.mainPurpose.toLowerCase().includes(q) ||
      med.genericName.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (filter === "expiring") return isExpiring(med);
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
            Hiện có <strong className="text-[#14281D]">{medicines.length} loại thuốc</strong> đang lưu trên tủ thuốc gia đình.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            type="button"
            onClick={() => setScanOpen(true)}
            className="h-11 min-h-[44px] rounded-xl bg-[#C85A32] px-4 text-[14px] font-bold text-[#FFFDF9] shadow-[0_8px_18px_-8px_rgba(200,90,50,0.45)] hover:bg-[#AE4924]"
          >
            <Camera className="h-4 w-4" />
            Quét ảnh thuốc (OCR)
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

      {error || actionError ? (
        <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-4 py-3 text-[14px] font-medium text-[#8A1515]">
          {error ?? actionError}
        </div>
      ) : null}

      <SafetyShelfBanner
        alerts={activeConflicts}
        expiringMedicines={expiringMedicines}
        isFilteringExpiring={filter === "expiring"}
        onToggleExpiringFilter={() => setFilter((c) => (c === "expiring" ? "all" : "expiring"))}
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="surface-apothecary h-48 animate-pulse rounded-[20px] bg-[#EFECE4]/60" />
          ))}
        </div>
      ) : medicines.length === 0 ? (
        <div className="surface-apothecary space-y-2 rounded-[22px] p-8 text-center">
          <p className="font-serif text-[20px] font-semibold text-[#14281D]">Tủ thuốc gia đình đang trống</p>
          <p className="text-[14px] text-[#425449]">
            Hãy bấm &ldquo;Thêm thuốc&rdquo; hoặc &ldquo;Quét ảnh thuốc (OCR)&rdquo; để bắt đầu lưu thuốc vào tủ.
          </p>
        </div>
      ) : filteredMedicines.length === 0 ? (
        <div className="surface-apothecary rounded-[20px] p-6 text-center">
          <p className="font-serif text-[18px] font-semibold text-[#14281D]">Chưa tìm thấy thuốc phù hợp</p>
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
              todayIso={todayIso}
              onEdit={(item) => {
                setEditingMedicine(item);
                setPrefillData(null);
                setFormOpen(true);
              }}
              onDelete={(id) => void deleteMedicine(id)}
            />
          ))}
        </div>
      )}

      <MedicineFormModal
        key={editingMedicine?.id ?? (prefillData ? `scan-${prefillData.name ?? ""}-${prefillData.dosageForm ?? ""}-${prefillData.quantity ?? ""}` : "new-med")}
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingMedicine(null);
          setPrefillData(null);
        }}
        mode={editingMedicine ? "edit" : "add"}
        initialData={editingMedicine ?? prefillData}
        existingMedicineNames={medicines.map((m) => m.name)}
        onSave={async (values) => {
          await saveMedicine(values, editingMedicine?.id);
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
