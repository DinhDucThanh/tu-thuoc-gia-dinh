import type {
  DosageForm,
  FamilyMember,
  MedicationSchedule,
  Medicine,
} from "@/types/medical";

export interface DbFamilyMember {
  id: string;
  user_id: string;
  name: string;
  relationship: string | null;
  date_of_birth: string | null;
  gender: "male" | "female" | "other" | null;
  weight_kg: number | string | null;
  allergies: string[] | null;
  chronic_conditions: string[] | null;
  notes: string | null;
}

export interface DbMedicine {
  id: string;
  user_id: string;
  name: string;
  generic_name: string | null;
  category: string | null;
  dosage_form: string | null;
  strength: string | null;
  quantity: number | string;
  unit: string;
  min_stock_alert: number | string;
  expiry_date: string | null;
  storage_location: string | null;
  usage_instructions: string | null;
}

export interface DbSchedule {
  id: string;
  user_id: string;
  family_member_id: string;
  medicine_id: string;
  dosage_amount: number | string;
  dosage_unit: string;
  frequency: string;
  times_of_day: string[] | null;
  meal_relation: string | null;
  is_active: boolean;
  notes: string | null;
}

export interface DbIntakeLog {
  id: string;
  schedule_id: string | null;
  family_member_id: string;
  medicine_id: string;
  scheduled_at?: string | null;
  taken_at: string;
  dosage_taken: number | string;
  dosage_unit: string;
  status: string;
  notes: string | null;
}

export function getLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatClockHHMM(input: string | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

export function toDbMealRelation(
  label: MedicationSchedule["mealRelation"],
): "before_meal" | "after_meal" | "with_meal" | "anytime" {
  if (label === "Trước ăn") return "before_meal";
  if (label === "Trong bữa ăn") return "with_meal";
  if (label === "Bất kỳ") return "anytime";
  return "after_meal";
}

export function fromDbMealRelation(
  value: string | null | undefined,
): MedicationSchedule["mealRelation"] {
  if (value === "before_meal") return "Trước ăn";
  if (value === "with_meal") return "Trong bữa ăn";
  if (value === "anytime") return "Bất kỳ";
  return "Sau ăn";
}

function inferForm(name: string, unit: string, raw?: string | null): DosageForm {
  if (raw === "tablet" || raw === "capsule" || raw === "sachet" || raw === "syrup") {
    return raw;
  }
  const source = `${name} ${unit}`.toLowerCase();
  if (/(gói|bột pha|cốm|smecta|oresol|acemuc|bio-acimin|trà hòa tan)/.test(source)) {
    return "sachet";
  }
  if (/(chai|lọ|ml|siro|sirô|ống|bổ phế|prospan|dung dịch|hỗn dịch)/.test(source)) {
    return "syrup";
  }
  if (/(nang|omeprazol|esomeprazol|eugica|boganic|cumargold|omega|amlor|cebraton|augmentin)/.test(source)) {
    return "capsule";
  }
  return "tablet";
}

function computeAge(dob: string | null, todayIso: string): number {
  if (!dob) return 0;
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  if (!y || !ty) return 0;
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return Math.max(0, age);
}

function deriveShortName(name: string, relationship: string | null): string {
  const parts = name.trim().split(/\s+/);
  const lastWord = parts[parts.length - 1] ?? name;
  const rel = relationship?.trim();
  if (rel && parts.length > 1) return `${rel} ${lastWord}`;
  return parts.length > 2 ? `${parts[parts.length - 2]} ${lastWord}` : name;
}

export function mapDbMedicineToUi(row: DbMedicine): Medicine {
  return {
    id: row.id,
    name: row.name,
    genericName: row.generic_name ?? "",
    mainPurpose: row.category ?? "Dùng theo hướng dẫn ghi trên vỏ hộp",
    category: row.category ?? "Thuốc gia đình",
    dosageForm: inferForm(row.name, row.unit, row.dosage_form),
    strength: row.strength ?? "",
    quantity: Number(row.quantity ?? 0),
    unit: row.unit || "viên",
    minStockAlert: Number(row.min_stock_alert ?? 5),
    expiryDate: row.expiry_date ?? "",
    storageLocation: row.storage_location ?? "Tủ thuốc gia đình",
    usageInstructions: row.usage_instructions ?? "",
  };
}

export function mapDbMemberToUi(
  row: DbFamilyMember,
  todayIso: string,
  schedules: DbSchedule[],
): FamilyMember {
  const age = computeAge(row.date_of_birth, todayIso);
  const hasEvening = schedules.some(
    (s) =>
      s.family_member_id === row.id &&
      (s.times_of_day ?? []).some((t) => Number(t.slice(0, 2)) >= 19),
  );
  const isChild = age > 0 && age <= 12;

  return {
    id: row.id,
    name: row.name,
    shortName: deriveShortName(row.name, row.relationship),
    relationship: row.relationship?.trim() || "Thành viên",
    age,
    dateOfBirth: row.date_of_birth,
    gender: row.gender,
    weightKg: row.weight_kg !== null ? Number(row.weight_kg) : undefined,
    allergies: row.allergies ?? [],
    chronicConditions: row.chronic_conditions ?? [],
    habitLabel: isChild
      ? "Cần bố mẹ nhắc uống"
      : hasEvening
        ? "Nhớ uống đúng cữ tối"
        : "Uống thuốc đều đặn",
    cluster: {
      code: isChild ? "assisted" : hasEvening ? "evening_risk" : "stable",
      label: isChild ? "Cần người thân hỗ trợ" : "Theo dõi lịch uống",
      adherenceRate: 90,
      summary: "Đồng bộ trực tiếp từ hồ sơ và lịch uống thuốc thực tế.",
    },
    notes: row.notes ?? "",
  };
}

export function expandSchedulesForToday(
  schedules: DbSchedule[],
  members: FamilyMember[],
  medicines: Medicine[],
  todayLogs: DbIntakeLog[],
): MedicationSchedule[] {
  const items: MedicationSchedule[] = [];

  for (const sch of schedules) {
    if (!sch.is_active) continue;
    const member = members.find((m) => m.id === sch.family_member_id);
    const medicine = medicines.find((m) => m.id === sch.medicine_id);
    if (!member || !medicine) continue;

    const times = (sch.times_of_day?.length ? sch.times_of_day : ["08:00"]).map(
      (t) => t.slice(0, 5),
    );
    const amount = Number(sch.dosage_amount ?? 1);
    const unit = sch.dosage_unit || medicine.unit;

    for (const timeLabel of times) {
      const matchedLog = todayLogs.find(
        (log) =>
          log.schedule_id === sch.id &&
          (log.status === "taken" || log.status === "skipped" || log.status === "missed") &&
          (log.notes?.includes(`slot:${timeLabel}`) || times.length === 1),
      );
      const hour = Number(timeLabel.split(":")[0] ?? 12);
      const resolvedStatus: MedicationSchedule["status"] =
        matchedLog?.status === "taken" || matchedLog?.status === "skipped" || matchedLog?.status === "missed"
          ? matchedLog.status
          : "pending";

      items.push({
        id: `${sch.id}::${timeLabel}`,
        scheduleDbId: sch.id,
        intakeLogId: matchedLog?.id,
        memberId: member.id,
        memberName: member.name,
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosageText: `${amount} ${unit}`,
        dosageAmount: amount,
        unit,
        timeLabel,
        mealRelation: fromDbMealRelation(sch.meal_relation),
        missedDoseRiskPercent: hour >= 19 ? 65 : 20,
        plainReminder: sch.notes ?? undefined,
        riskReason: sch.notes ?? "Theo lịch uống hằng ngày.",
        stockRemaining: medicine.quantity,
        status: resolvedStatus,
        takenAtLabel: matchedLog ? formatClockHHMM(matchedLog.taken_at) : undefined,
      });
    }
  }

  return items.sort((a, b) => a.timeLabel.localeCompare(b.timeLabel));
}
