export type BehaviorClusterCode =
  | "stable"
  | "evening_risk"
  | "weekend_drift"
  | "assisted";

export type DosageForm = "tablet" | "capsule" | "sachet" | "syrup";

export interface BehaviorCluster {
  code: BehaviorClusterCode;
  label: string;
  adherenceRate: number;
  summary: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  shortName: string;
  relationship: string;
  age: number;
  dateOfBirth?: string | null;
  gender?: "male" | "female" | "other" | null;
  weightKg?: number;
  allergies: string[];
  chronicConditions: string[];
  habitLabel: string;
  cluster: BehaviorCluster;
  notes: string;
}

export interface FamilyMemberDraft {
  name: string;
  relationship: string;
  dateOfBirth: string;
  gender: "male" | "female" | "other" | "";
  weightKg?: number;
  allergies: string[];
  chronicConditions: string[];
  notes: string;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  mainPurpose: string;
  category: string;
  dosageForm?: DosageForm;
  strength: string;
  quantity: number;
  unit: string;
  minStockAlert: number;
  expiryDate: string;
  storageLocation: string;
  usageInstructions: string;
}

export interface ScheduleDraft {
  familyMemberId: string;
  medicineId: string;
  dosageAmount: number;
  dosageUnit: string;
  timesOfDay: string[];
  mealRelation: "Trước ăn" | "Sau ăn" | "Trong bữa ăn" | "Bất kỳ";
  notes: string;
}

export type DdiSeverity = "Không" | "Nhẹ" | "Trung bình" | "Nghiêm trọng";

export interface DdiAlert {
  id: string;
  drugA: string;
  drugB: string;
  severity: DdiSeverity;
  confidencePercent: number;
  plainWarning: string;
  mechanism: string;
  recommendation: string;
  affectedMembers: string[];
}

export interface MedicationSchedule {
  id: string;
  scheduleDbId?: string;
  intakeLogId?: string;
  memberId: string;
  memberName: string;
  medicineId: string;
  medicineName: string;
  dosageText: string;
  dosageAmount: number;
  unit: string;
  timeLabel: string;
  mealRelation: "Trước ăn" | "Sau ăn" | "Trong bữa ăn" | "Bất kỳ";
  missedDoseRiskPercent: number;
  plainReminder?: string;
  riskReason: string;
  stockRemaining: number;
  status: "pending" | "taken" | "skipped" | "missed";
  takenAtLabel?: string;
}

export interface ChatSafetyAlert {
  level: "danger" | "warning";
  title: string;
  detail: string;
}

export interface ChatCitation {
  id: string;
  title: string;
  source: string;
  hybridScore: number;
  excerpt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestampLabel: string;
  createdAt?: string;
  memberName?: string;
  safetyAlert?: ChatSafetyAlert;
  mlInsights?: string[];
  citations?: ChatCitation[];
  disclaimer?: string;
}

export interface ChatSession {
  id: string;
  familyMemberId: string | null;
  memberNameSnapshot: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface DrugDocumentItem {
  id: string;
  title: string;
  genericName: string;
  category: string;
  source: string;
  chunksCount: number;
  updatedAt: string;
  summary: string;
  keywords: string[];
  baseVectorScore: number;
}

export interface MlModelBenchmark {
  id: string;
  modelFile: string;
  displayName: string;
  algorithm: string;
  primaryMetricLabel: string;
  primaryMetricValue: number;
  primaryMetricDisplay: string;
  secondaryMetrics: { label: string; value: string }[];
  chartPath: string;
  summary: string;
}
