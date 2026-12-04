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
  recordDoseStatusDb,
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
  action: "taken" | "skipped" | "missed";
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
  setRecentLogs: React.Dispatch<React.SetStateAction<DbIntakeLog[]>>;
  setMemberIdState: React.Dispatch<React.SetStateAction<string>>;
  setLastTaken: React.Dispatch<React.SetStateAction<LastTakenRecord | null>>;
  setActionError: React.Dispatch<React.SetStateAction<string | null>>;
}

/** Đóng gói các thao tác CRUD & ghi nhận uống/bỏ qua cữ đồng bộ với Supabase. */
export function useCareMutations({
  userId, medicines, members, schedules, lastTaken,
  setRawMedicines, setRawMembers, setRawSchedules,
  setTodayLogs, setRecentLogs, setMemberIdState, setLastTaken, setActionError,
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
    if (!target || target.status !== "pending") return;
    const med = medicines.find((m) => m.id === target.medicineId);
    const now = new Date();
    const { logId, nextQuantity } = await recordDoseIntakeDb(
      createClient(), requireUid(), target, med?.quantity ?? target.stockRemaining, now,
    );
    const [hStr, mStr] = target.timeLabel.split(":");
    const schedAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(hStr) || 8, Number(mStr) || 0).toISOString();
    const newLog: DbIntakeLog = {
      id: logId, schedule_id: target.scheduleDbId ?? null,
      family_member_id: target.memberId, medicine_id: target.medicineId,
      scheduled_at: schedAt, taken_at: now.toISOString(),
      dosage_taken: target.dosageAmount, dosage_unit: target.unit,
      status: "taken", notes: `slot:${target.timeLabel}`,
    };
    setRawMedicines((prev) => prev.map((m) => (m.id === target.medicineId ? { ...m, quantity: nextQuantity } : m)));
    setTodayLogs((prev) => [newLog, ...prev]);
    setRecentLogs((prev) => [newLog, ...prev]);
    const who = members.find((m) => m.id === target.memberId)?.shortName ?? target.memberName;
    setLastTaken({
      logId, medicineId: target.medicineId, dosageAmount: target.dosageAmount, action: "taken",
      message: `Đã ghi nhận ${who} uống ${target.dosageText} ${target.medicineName} lúc ${formatClockHHMM(now)}.`,
    });
  }, "Không ghi nhận được lần uống thuốc."), [medicines, members, requireUid, runSafe, schedules, setLastTaken, setRawMedicines, setRecentLogs, setTodayLogs]);

  const markDoseSkipped = React.useCallback((doseId: string, status: "skipped" | "missed" = "skipped") => runSafe(async () => {
    const target = schedules.find((s) => s.id === doseId);
    if (!target || target.status !== "pending") return;
    const now = new Date();
    const { logId } = await recordDoseStatusDb(createClient(), requireUid(), target, status, now);
    const [hStr, mStr] = target.timeLabel.split(":");
    const schedAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(hStr) || 8, Number(mStr) || 0).toISOString();
    const newLog: DbIntakeLog = {
      id: logId, schedule_id: target.scheduleDbId ?? null,
      family_member_id: target.memberId, medicine_id: target.medicineId,
      scheduled_at: schedAt, taken_at: now.toISOString(),
      dosage_taken: Math.max(0.5, target.dosageAmount), dosage_unit: target.unit,
      status, notes: `slot:${target.timeLabel}`,
    };
    setTodayLogs((prev) => [newLog, ...prev]);
    setRecentLogs((prev) => [newLog, ...prev]);
    const who = members.find((m) => m.id === target.memberId)?.shortName ?? target.memberName;
    setLastTaken({
      logId, medicineId: target.medicineId, dosageAmount: target.dosageAmount, action: status,
      message: `Đã ghi nhận ${who} ${status === "missed" ? "lỡ cữ" : "bỏ qua"} ${target.medicineName} lúc ${target.timeLabel}.`,
    });
  }, "Không ghi nhận được trạng thái bỏ qua cữ."), [members, requireUid, runSafe, schedules, setLastTaken, setRecentLogs, setTodayLogs]);

  const undoLastTaken = React.useCallback(() => runSafe(async () => {
    if (!lastTaken) return;
    const med = medicines.find((m) => m.id === lastTaken.medicineId);
    const restored = lastTaken.action === "taken"
      ? Number(((med?.quantity ?? 0) + lastTaken.dosageAmount).toFixed(2))
      : null;
    await undoDoseIntakeDb(createClient(), requireUid(), lastTaken.logId, lastTaken.medicineId, restored);
    setTodayLogs((prev) => prev.filter((l) => l.id !== lastTaken.logId));
    setRecentLogs((prev) => prev.filter((l) => l.id !== lastTaken.logId));
    if (restored !== null) {
      setRawMedicines((prev) => prev.map((m) => (m.id === lastTaken.medicineId ? { ...m, quantity: restored } : m)));
    }
    setLastTaken(null);
  }, "Không hoàn tác được thao tác vừa rồi."), [lastTaken, medicines, requireUid, runSafe, setLastTaken, setRawMedicines, setRecentLogs, setTodayLogs]);

  return {
    saveMedicine, deleteMedicine, saveFamilyMember, deleteFamilyMember,
    createSchedule, deleteSchedule, markDoseTaken, markDoseSkipped, undoLastTaken,
  };
}
