"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import {
  formatClockHHMM,
  type DbFamilyMember,
  type DbIntakeLog,
  type DbMedicine,
  type DbSchedule,
} from "@/lib/supabase/care-mappers";
import {
  createScheduleDb,
  deleteFamilyMemberDb,
  deleteMedicineDb,
  deleteScheduleDb,
  recordDoseIntakeDb,
  undoDoseIntakeDb,
  upsertFamilyMemberDb,
  upsertMedicineDb,
  type MedicineInput,
} from "@/lib/supabase/care-service";
import type {
  FamilyMember,
  FamilyMemberDraft,
  MedicationSchedule,
  Medicine,
  ScheduleDraft,
} from "@/types/medical";

export interface LastTakenRecord {
  logId: string;
  medicineId: string;
  dosageAmount: number;
  message: string;
}

interface UseCareMutationsArgs {
  userId: string | null;
  medicines: Medicine[];
  members: FamilyMember[];
  schedules: MedicationSchedule[];
  lastTaken: LastTakenRecord | null;
  setRawMedicines: React.Dispatch<React.SetStateAction<DbMedicine[]>>;
  setRawMembers: React.Dispatch<React.SetStateAction<DbFamilyMember[]>>;
  setRawSchedules: React.Dispatch<React.SetStateAction<DbSchedule[]>>;
  setTodayLogs: React.Dispatch<React.SetStateAction<DbIntakeLog[]>>;
  setMemberIdState: React.Dispatch<React.SetStateAction<string>>;
  setLastTaken: React.Dispatch<React.SetStateAction<LastTakenRecord | null>>;
  setActionError: React.Dispatch<React.SetStateAction<string | null>>;
}

/** Đóng gói các thao tác CRUD & ghi nhận uống thuốc đồng bộ với Supabase. */
export function useCareMutations({
  userId, medicines, members, schedules, lastTaken,
  setRawMedicines, setRawMembers, setRawSchedules,
  setTodayLogs, setMemberIdState, setLastTaken, setActionError,
}: UseCareMutationsArgs) {
  const requireUid = React.useCallback(() => {
    if (!userId) throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    return userId;
  }, [userId]);

  const runSafe = React.useCallback(async (fn: () => Promise<void>, fallback: string) => {
    try {
      setActionError(null);
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : fallback);
    }
  }, [setActionError]);

  const saveMedicine = React.useCallback(async (values: MedicineInput, editingId?: string) => {
    setActionError(null);
    const saved = await upsertMedicineDb(createClient(), requireUid(), values, editingId);
    setRawMedicines((prev) =>
      editingId ? prev.map((m) => (m.id === editingId ? saved : m)) : [saved, ...prev],
    );
  }, [requireUid, setActionError, setRawMedicines]);

  const deleteMedicine = React.useCallback((id: string) => runSafe(async () => {
    await deleteMedicineDb(createClient(), requireUid(), id);
    setRawMedicines((prev) => prev.filter((item) => item.id !== id));
    setRawSchedules((prev) => prev.filter((s) => s.medicine_id !== id));
  }, "Không xóa được thuốc."), [requireUid, runSafe, setRawMedicines, setRawSchedules]);

  const saveFamilyMember = React.useCallback(async (draft: FamilyMemberDraft, editingId?: string) => {
    setActionError(null);
    const saved = await upsertFamilyMemberDb(createClient(), requireUid(), draft, editingId);
    setRawMembers((prev) =>
      editingId ? prev.map((m) => (m.id === editingId ? saved : m)) : [...prev, saved],
    );
    setMemberIdState(saved.id);
  }, [requireUid, setActionError, setMemberIdState, setRawMembers]);

  const deleteFamilyMember = React.useCallback((id: string) => runSafe(async () => {
    await deleteFamilyMemberDb(createClient(), requireUid(), id);
    setRawMembers((prev) => prev.filter((m) => m.id !== id));
    setRawSchedules((prev) => prev.filter((s) => s.family_member_id !== id));
  }, "Không xóa được hồ sơ."), [requireUid, runSafe, setRawMembers, setRawSchedules]);

  const createSchedule = React.useCallback(async (draft: ScheduleDraft) => {
    setActionError(null);
    const saved = await createScheduleDb(createClient(), requireUid(), draft);
    setRawSchedules((prev) => [...prev, saved]);
  }, [requireUid, setActionError, setRawSchedules]);

  const deleteSchedule = React.useCallback((scheduleDbId: string) => runSafe(async () => {
    await deleteScheduleDb(createClient(), requireUid(), scheduleDbId);
    setRawSchedules((prev) => prev.filter((s) => s.id !== scheduleDbId));
  }, "Không xóa được lịch uống."), [requireUid, runSafe, setRawSchedules]);

  const markDoseTaken = React.useCallback((doseId: string) => runSafe(async () => {
    const target = schedules.find((s) => s.id === doseId);
    if (!target || target.status === "taken") return;
    const med = medicines.find((m) => m.id === target.medicineId);
    const now = new Date();
    const { logId, nextQuantity } = await recordDoseIntakeDb(
      createClient(), requireUid(), target, med?.quantity ?? target.stockRemaining, now,
    );
    setRawMedicines((prev) =>
      prev.map((m) => (m.id === target.medicineId ? { ...m, quantity: nextQuantity } : m)),
    );
    setTodayLogs((prev) => [{
      id: logId, schedule_id: target.scheduleDbId ?? null,
      family_member_id: target.memberId, medicine_id: target.medicineId,
      taken_at: now.toISOString(), dosage_taken: target.dosageAmount,
      dosage_unit: target.unit, status: "taken", notes: `slot:${target.timeLabel}`,
    }, ...prev]);
    const who = members.find((m) => m.id === target.memberId)?.shortName ?? target.memberName;
    setLastTaken({
      logId, medicineId: target.medicineId, dosageAmount: target.dosageAmount,
      message: `Đã ghi nhận ${who} uống ${target.dosageText} ${target.medicineName} lúc ${formatClockHHMM(now)}.`,
    });
  }, "Không ghi nhận được lần uống thuốc."), [medicines, members, requireUid, runSafe, schedules, setLastTaken, setRawMedicines, setTodayLogs]);

  const undoLastTaken = React.useCallback(() => runSafe(async () => {
    if (!lastTaken) return;
    const med = medicines.find((m) => m.id === lastTaken.medicineId);
    const restored = Number(((med?.quantity ?? 0) + lastTaken.dosageAmount).toFixed(2));
    await undoDoseIntakeDb(createClient(), requireUid(), lastTaken.logId, lastTaken.medicineId, restored);
    setTodayLogs((prev) => prev.filter((l) => l.id !== lastTaken.logId));
    setRawMedicines((prev) =>
      prev.map((m) => (m.id === lastTaken.medicineId ? { ...m, quantity: restored } : m)),
    );
    setLastTaken(null);
  }, "Không hoàn tác được lần uống."), [lastTaken, medicines, requireUid, runSafe, setLastTaken, setRawMedicines, setTodayLogs]);

  return {
    saveMedicine, deleteMedicine, saveFamilyMember, deleteFamilyMember,
    createSchedule, deleteSchedule, markDoseTaken, undoLastTaken,
  };
}
