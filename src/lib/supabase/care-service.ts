import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  FamilyMemberDraft,
  MedicationSchedule,
  Medicine,
  ScheduleDraft,
} from "@/types/medical";
import {
  toDbMealRelation,
  type DbFamilyMember,
  type DbIntakeLog,
  type DbMedicine,
  type DbSchedule,
} from "./care-mappers";

export type MedicineInput = Omit<Medicine, "id">;

export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User,
): Promise<void> {
  const fullName =
    (user.user_metadata?.full_name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Thành viên gia đình";
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: fullName }, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

export async function fetchAllCareData(
  supabase: SupabaseClient,
  userId: string,
  todayIso: string,
): Promise<{
  members: DbFamilyMember[];
  medicines: DbMedicine[];
  schedules: DbSchedule[];
  todayLogs: DbIntakeLog[];
  recentLogs: DbIntakeLog[];
}> {
  const [y, m, d] = todayIso.split("-").map(Number);
  const startDay = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
  const start30d = new Date(y, m - 1, d - 30, 0, 0, 0, 0).toISOString();
  const endDay = new Date(y, m - 1, d + 1, 0, 0, 0, 0).toISOString();

  const [membersRes, medsRes, schedulesRes, logsRes] = await Promise.all([
    supabase
      .from("family_members")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("medicines")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("schedules")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
    supabase
      .from("intake_logs")
      .select("*")
      .eq("user_id", userId)
      .gte("taken_at", start30d)
      .lt("taken_at", endDay)
      .order("taken_at", { ascending: false })
      .limit(600),
  ]);

  const firstErr =
    membersRes.error || medsRes.error || schedulesRes.error || logsRes.error;
  if (firstErr) throw new Error(firstErr.message);

  const recentLogs = (logsRes.data ?? []) as DbIntakeLog[];
  const todayLogs = recentLogs.filter(
    (log) => log.taken_at >= startDay && log.taken_at < endDay,
  );

  return {
    members: (membersRes.data ?? []) as DbFamilyMember[],
    medicines: (medsRes.data ?? []) as DbMedicine[],
    schedules: (schedulesRes.data ?? []) as DbSchedule[],
    todayLogs,
    recentLogs,
  };
}

export async function upsertMedicineDb(
  supabase: SupabaseClient,
  userId: string,
  values: MedicineInput,
  editingId?: string,
): Promise<DbMedicine> {
  const payload = {
    user_id: userId,
    name: values.name.trim(),
    generic_name: values.genericName.trim() || null,
    category: values.mainPurpose.trim() || values.category.trim() || null,
    dosage_form: values.dosageForm ?? "tablet",
    strength: values.strength.trim() || null,
    quantity: Math.max(0, Number(values.quantity) || 0),
    unit: values.unit.trim() || "viên",
    min_stock_alert: Math.max(0, Number(values.minStockAlert) || 0),
    expiry_date: values.expiryDate.trim() || null,
    storage_location: values.storageLocation.trim() || null,
    usage_instructions: values.usageInstructions.trim() || null,
  };

  const query = editingId
    ? supabase
        .from("medicines")
        .update(payload)
        .eq("id", editingId)
        .eq("user_id", userId)
        .select("*")
        .single()
    : supabase.from("medicines").insert(payload).select("*").single();

  const { data, error } = await query;
  if (error || !data) throw new Error(error?.message ?? "Không lưu được thuốc.");
  return data as DbMedicine;
}

export async function deleteMedicineDb(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const { error } = await supabase
    .from("medicines")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function upsertFamilyMemberDb(
  supabase: SupabaseClient,
  userId: string,
  draft: FamilyMemberDraft,
  editingId?: string,
): Promise<DbFamilyMember> {
  const payload = {
    user_id: userId,
    name: draft.name.trim(),
    relationship: draft.relationship.trim() || null,
    date_of_birth: draft.dateOfBirth.trim() || null,
    gender: draft.gender || null,
    weight_kg: draft.weightKg && draft.weightKg > 0 ? draft.weightKg : null,
    allergies: draft.allergies,
    chronic_conditions: draft.chronicConditions,
    notes: draft.notes.trim() || null,
  };

  const query = editingId
    ? supabase
        .from("family_members")
        .update(payload)
        .eq("id", editingId)
        .eq("user_id", userId)
        .select("*")
        .single()
    : supabase.from("family_members").insert(payload).select("*").single();

  const { data, error } = await query;
  if (error || !data) {
    throw new Error(error?.message ?? "Không lưu được hồ sơ thành viên.");
  }
  return data as DbFamilyMember;
}

export async function deleteFamilyMemberDb(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const { error } = await supabase
    .from("family_members")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function createScheduleDb(
  supabase: SupabaseClient,
  userId: string,
  draft: ScheduleDraft,
): Promise<DbSchedule> {
  const payload = {
    user_id: userId,
    family_member_id: draft.familyMemberId,
    medicine_id: draft.medicineId,
    dosage_amount: Math.max(0.5, Number(draft.dosageAmount) || 1),
    dosage_unit: draft.dosageUnit.trim() || "viên",
    frequency: "daily",
    times_of_day: draft.timesOfDay.length > 0 ? draft.timesOfDay : ["08:00"],
    meal_relation: toDbMealRelation(draft.mealRelation),
    is_active: true,
    notes: draft.notes.trim() || null,
  };

  const { data, error } = await supabase
    .from("schedules")
    .insert(payload)
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(error?.message ?? "Không tạo được lịch uống thuốc.");
  }
  return data as DbSchedule;
}

export async function deleteScheduleDb(
  supabase: SupabaseClient,
  userId: string,
  scheduleDbId: string,
): Promise<void> {
  const { error } = await supabase
    .from("schedules")
    .delete()
    .eq("id", scheduleDbId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function recordDoseIntakeDb(
  supabase: SupabaseClient,
  userId: string,
  dose: MedicationSchedule,
  currentQuantity: number,
  now: Date,
): Promise<{ logId: string; nextQuantity: number }> {
  const nextQuantity = Math.max(
    0,
    Number((currentQuantity - dose.dosageAmount).toFixed(2)),
  );
  const [hourStr, minStr] = dose.timeLabel.split(":");
  const scheduledDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    Number(hourStr) || 8,
    Number(minStr) || 0,
  );

  const { error: medError } = await supabase
    .from("medicines")
    .update({ quantity: nextQuantity })
    .eq("id", dose.medicineId)
    .eq("user_id", userId);
  if (medError) throw new Error(medError.message);

  const { data: logData, error: logError } = await supabase
    .from("intake_logs")
    .insert({
      user_id: userId,
      schedule_id: dose.scheduleDbId ?? null,
      family_member_id: dose.memberId,
      medicine_id: dose.medicineId,
      scheduled_at: scheduledDate.toISOString(),
      taken_at: now.toISOString(),
      dosage_taken: dose.dosageAmount,
      dosage_unit: dose.unit,
      status: "taken",
      notes: `slot:${dose.timeLabel}`,
    })
    .select("id")
    .single();

  if (logError || !logData) {
    await supabase
      .from("medicines")
      .update({ quantity: currentQuantity })
      .eq("id", dose.medicineId)
      .eq("user_id", userId);
    throw new Error(logError?.message ?? "Không ghi nhận được lịch sử uống thuốc.");
  }

  return { logId: logData.id as string, nextQuantity };
}

export async function recordDoseStatusDb(
  supabase: SupabaseClient,
  userId: string,
  dose: MedicationSchedule,
  status: "skipped" | "missed",
  now: Date,
  reason?: string,
): Promise<{ logId: string }> {
  const [hourStr, minStr] = dose.timeLabel.split(":");
  const scheduledDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    Number(hourStr) || 8,
    Number(minStr) || 0,
  );
  const { data: logData, error: logError } = await supabase
    .from("intake_logs")
    .insert({
      user_id: userId,
      schedule_id: dose.scheduleDbId ?? null,
      family_member_id: dose.memberId,
      medicine_id: dose.medicineId,
      scheduled_at: scheduledDate.toISOString(),
      taken_at: now.toISOString(),
      dosage_taken: Math.max(0.5, Number(dose.dosageAmount) || 1),
      dosage_unit: dose.unit,
      status,
      notes: reason ? `slot:${dose.timeLabel} | ${reason}` : `slot:${dose.timeLabel}`,
    })
    .select("id")
    .single();

  if (logError || !logData) {
    throw new Error(logError?.message ?? "Không ghi nhận được trạng thái cữ thuốc.");
  }
  return { logId: logData.id as string };
}

export async function undoDoseIntakeDb(
  supabase: SupabaseClient,
  userId: string,
  logId: string,
  medicineId: string,
  restoredQuantity: number | null,
): Promise<void> {
  const { error: delError } = await supabase
    .from("intake_logs")
    .delete()
    .eq("id", logId)
    .eq("user_id", userId);
  if (delError) throw new Error(delError.message);

  if (restoredQuantity !== null) {
    const { error: medError } = await supabase
      .from("medicines")
      .update({ quantity: Math.max(0, restoredQuantity) })
      .eq("id", medicineId)
      .eq("user_id", userId);
    if (medError) throw new Error(medError.message);
  }
}
