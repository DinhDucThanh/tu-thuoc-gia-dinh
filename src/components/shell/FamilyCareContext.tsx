"use client";

import * as React from "react";
import { FAMILY_MEMBERS, INITIAL_SCHEDULES } from "@/lib/mock-data/family-data";
import { INITIAL_MEDICINES } from "@/lib/mock-data/medicines-data";
import type {
  FamilyMember,
  MedicationSchedule,
  Medicine,
} from "@/types/medical";

export type MedicineDraft = Omit<Medicine, "id">;

export interface LastTakenRecord {
  scheduleId: string;
  medicineId: string;
  dosageAmount: number;
  message: string;
}

interface FamilyCareContextValue {
  members: FamilyMember[];
  selectedMemberId: string;
  selectedMember: FamilyMember;
  hasSelectedManually: boolean;
  setSelectedMemberId: (id: string) => void;
  schedules: MedicationSchedule[];
  medicines: Medicine[];
  lastTaken: LastTakenRecord | null;
  markDoseTaken: (scheduleId: string) => void;
  undoLastTaken: () => void;
  clearLastTaken: () => void;
  saveMedicine: (values: MedicineDraft, editingId?: string) => void;
  deleteMedicine: (id: string) => void;
}

const FamilyCareContext = React.createContext<FamilyCareContextValue | null>(
  null,
);

function adjustScheduleStock(
  items: MedicationSchedule[],
  targetId: string,
  medicineId: string,
  delta: number,
  nextStatus: "taken" | "pending",
  takenAtLabel?: string,
): MedicationSchedule[] {
  return items.map((item) => {
    if (item.id === targetId) {
      return {
        ...item,
        status: nextStatus,
        takenAtLabel,
        stockRemaining: Math.max(0, item.stockRemaining + delta),
      };
    }
    if (item.medicineId === medicineId) {
      return { ...item, stockRemaining: Math.max(0, item.stockRemaining + delta) };
    }
    return item;
  });
}

/** Quản lý đồng bộ thành viên đang chọn, lịch uống thuốc và tồn kho tủ thuốc. */
export function FamilyCareProvider({ children }: { children: React.ReactNode }) {
  const [selectedMemberId, setMemberIdState] = React.useState(FAMILY_MEMBERS[0].id);
  const [hasSelectedManually, setHasSelectedManually] = React.useState(false);
  const [schedules, setSchedules] = React.useState<MedicationSchedule[]>(INITIAL_SCHEDULES);
  const [medicines, setMedicines] = React.useState<Medicine[]>(INITIAL_MEDICINES);
  const [lastTaken, setLastTaken] = React.useState<LastTakenRecord | null>(null);
  const idCounterRef = React.useRef(100);

  const selectedMember =
    FAMILY_MEMBERS.find((m) => m.id === selectedMemberId) ?? FAMILY_MEMBERS[0];

  const setSelectedMemberId = React.useCallback((id: string) => {
    setMemberIdState(id);
    setHasSelectedManually(true);
    setLastTaken(null);
  }, []);

  const markDoseTaken = React.useCallback(
    (scheduleId: string) => {
      const target = schedules.find((s) => s.id === scheduleId);
      if (!target || target.status === "taken") return;

      const now = new Date();
      const clock = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes(),
      ).padStart(2, "0")}`;
      const member =
        FAMILY_MEMBERS.find((m) => m.id === target.memberId) ?? selectedMember;

      setSchedules((prev) =>
        adjustScheduleStock(prev, scheduleId, target.medicineId, -target.dosageAmount, "taken", clock),
      );
      setMedicines((prev) =>
        prev.map((med) =>
          med.id === target.medicineId
            ? { ...med, quantity: Math.max(0, med.quantity - target.dosageAmount) }
            : med,
        ),
      );
      setLastTaken({
        scheduleId: target.id,
        medicineId: target.medicineId,
        dosageAmount: target.dosageAmount,
        message: `Đã ghi nhận ${member.shortName} uống ${target.dosageText} ${target.medicineName} lúc ${clock}.`,
      });
    },
    [schedules, selectedMember],
  );

  const undoLastTaken = React.useCallback(() => {
    if (!lastTaken) return;
    setSchedules((prev) =>
      adjustScheduleStock(prev, lastTaken.scheduleId, lastTaken.medicineId, lastTaken.dosageAmount, "pending"),
    );
    setMedicines((prev) =>
      prev.map((med) =>
        med.id === lastTaken.medicineId
          ? { ...med, quantity: med.quantity + lastTaken.dosageAmount }
          : med,
      ),
    );
    setLastTaken(null);
  }, [lastTaken]);

  const saveMedicine = React.useCallback(
    (values: MedicineDraft, editingId?: string) => {
      if (editingId) {
        setMedicines((prev) =>
          prev.map((m) => (m.id === editingId ? { ...values, id: m.id } : m)),
        );
        return;
      }
      const nextSeq = idCounterRef.current + 1;
      idCounterRef.current = nextSeq;
      setMedicines((prev) => [{ ...values, id: `med-custom-${nextSeq}` }, ...prev]);
    },
    [],
  );

  const deleteMedicine = React.useCallback((id: string) => {
    setMedicines((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const value: FamilyCareContextValue = {
    members: FAMILY_MEMBERS,
    selectedMemberId,
    selectedMember,
    hasSelectedManually,
    setSelectedMemberId,
    schedules,
    medicines,
    lastTaken,
    markDoseTaken,
    undoLastTaken,
    clearLastTaken: () => setLastTaken(null),
    saveMedicine,
    deleteMedicine,
  };

  return (
    <FamilyCareContext.Provider value={value}>
      {children}
    </FamilyCareContext.Provider>
  );
}

export function useFamilyCare(): FamilyCareContextValue {
  const ctx = React.useContext(FamilyCareContext);
  if (!ctx) {
    throw new Error("useFamilyCare must be used inside FamilyCareProvider.");
  }
  return ctx;
}
