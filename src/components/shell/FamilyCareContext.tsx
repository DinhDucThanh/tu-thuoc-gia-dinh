"use client";

import * as React from "react";
import { REFERENCE_DATE_ISO } from "@/lib/mock-data/medicines-data";
import { createClient } from "@/lib/supabase/client";
import {
  expandSchedulesForToday,
  getLocalDateIso,
  mapDbMedicineToUi,
  mapDbMemberToUi,
  type DbFamilyMember,
  type DbIntakeLog,
  type DbMedicine,
  type DbSchedule,
} from "@/lib/supabase/care-mappers";
import { ensureUserProfile, fetchAllCareData } from "@/lib/supabase/care-service";
import type {
  FamilyMember,
  FamilyMemberDraft,
  MedicationSchedule,
  Medicine,
  ScheduleDraft,
} from "@/types/medical";
import { useCareMlEnrichment } from "@/lib/ml/use-care-ml";
import { useCareMutations, type LastTakenRecord } from "./useCareMutations";

export type MedicineDraft = Omit<Medicine, "id">;
export type { LastTakenRecord };

interface FamilyCareContextValue {
  userId: string | null;
  userEmail: string | null;
  userDisplayName: string;
  todayIso: string;
  loading: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  members: FamilyMember[];
  selectedMemberId: string;
  selectedMember: FamilyMember | null;
  hasSelectedManually: boolean;
  setSelectedMemberId: (id: string) => void;
  schedules: MedicationSchedule[];
  medicines: Medicine[];
  lastTaken: LastTakenRecord | null;
  markDoseTaken: (scheduleId: string) => Promise<void>;
  markDoseSkipped: (scheduleId: string, status?: "skipped" | "missed") => Promise<void>;
  undoLastTaken: () => Promise<void>;
  saveMedicine: (values: MedicineDraft, editingId?: string) => Promise<void>;
  deleteMedicine: (id: string) => Promise<void>;
  saveFamilyMember: (draft: FamilyMemberDraft, editingId?: string) => Promise<void>;
  deleteFamilyMember: (id: string) => Promise<void>;
  createSchedule: (draft: ScheduleDraft) => Promise<void>;
  deleteSchedule: (scheduleDbId: string) => Promise<void>;
}

const FamilyCareContext = React.createContext<FamilyCareContextValue | null>(null);

/** Quản lý đồng bộ thành viên, tủ thuốc, lịch uống và nhật ký uống trực tiếp với Supabase. */
export function FamilyCareProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = React.useState<string | null>(null);
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [userDisplayName, setUserDisplayName] = React.useState("bạn");
  const [todayIso, setTodayIso] = React.useState(REFERENCE_DATE_ISO);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const [rawMembers, setRawMembers] = React.useState<DbFamilyMember[]>([]);
  const [rawMedicines, setRawMedicines] = React.useState<DbMedicine[]>([]);
  const [rawSchedules, setRawSchedules] = React.useState<DbSchedule[]>([]);
  const [todayLogs, setTodayLogs] = React.useState<DbIntakeLog[]>([]);
  const [recentLogs, setRecentLogs] = React.useState<DbIntakeLog[]>([]);

  const [selectedMemberId, setMemberIdState] = React.useState("");
  const [hasSelectedManually, setHasSelectedManually] = React.useState(false);
  const [lastTaken, setLastTaken] = React.useState<LastTakenRecord | null>(null);

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();

    const loadSessionAndData = async () => {
      try {
        const localToday = getLocalDateIso(new Date());
        const {
          data: { user },
          error: authErr,
        } = await supabase.auth.getUser();
        if (!active) return;
        if (authErr) throw new Error(authErr.message);

        if (!user) {
          setUserId(null);
          setUserEmail(null);
          setUserDisplayName("bạn");
          setRawMembers([]);
          setRawMedicines([]);
          setRawSchedules([]);
          setTodayLogs([]);
          setLoading(false);
          return;
        }

        await ensureUserProfile(supabase, user);
        const snapshot = await fetchAllCareData(supabase, user.id, localToday);
        if (!active) return;

        const displayName =
          (user.user_metadata?.full_name as string | undefined)?.trim() ||
          user.email?.split("@")[0] ||
          "bạn";
        setTodayIso(localToday);
        setUserId(user.id);
        setUserEmail(user.email ?? null);
        setUserDisplayName(displayName);
        setRawMembers(snapshot.members);
        setRawMedicines(snapshot.medicines);
        setRawSchedules(snapshot.schedules);
        setTodayLogs(snapshot.todayLogs);
        setRecentLogs(snapshot.recentLogs);
        setError(null);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Không thể tải dữ liệu Supabase.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSessionAndData();
    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void loadSessionAndData();
      }
    });
    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  const medicines = React.useMemo(() => rawMedicines.map(mapDbMedicineToUi), [rawMedicines]);
  const baseMembers = React.useMemo(
    () => rawMembers.map((m) => mapDbMemberToUi(m, todayIso, rawSchedules)),
    [rawMembers, todayIso, rawSchedules],
  );
  const baseSchedules = React.useMemo(
    () => expandSchedulesForToday(rawSchedules, baseMembers, medicines, todayLogs),
    [rawSchedules, baseMembers, medicines, todayLogs],
  );
  const { members, schedules } = useCareMlEnrichment(baseMembers, baseSchedules, medicines, recentLogs);
  const selectedMember = members.find((m) => m.id === selectedMemberId) ?? members[0] ?? null;

  const setSelectedMemberId = React.useCallback((id: string) => {
    setMemberIdState(id);
    setHasSelectedManually(true);
    setLastTaken(null);
  }, []);

  const mutations = useCareMutations({
    userId, medicines, members, schedules, lastTaken,
    setRawMedicines, setRawMembers, setRawSchedules, setTodayLogs, setRecentLogs,
    setMemberIdState, setLastTaken, setActionError,
  });

  const value: FamilyCareContextValue = {
    userId, userEmail, userDisplayName, todayIso, loading, error, actionError,
    clearActionError: () => setActionError(null),
    members, selectedMemberId: selectedMember?.id ?? "", selectedMember,
    hasSelectedManually, setSelectedMemberId, schedules, medicines, lastTaken,
    ...mutations,
  };

  return <FamilyCareContext.Provider value={value}>{children}</FamilyCareContext.Provider>;
}

export function useFamilyCare(): FamilyCareContextValue {
  const ctx = React.useContext(FamilyCareContext);
  if (!ctx) throw new Error("useFamilyCare must be used inside FamilyCareProvider.");
  return ctx;
}
