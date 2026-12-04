"use client";

import * as React from "react";
import type { DbIntakeLog } from "@/lib/supabase/care-mappers";
import type {
  BehaviorClusterCode,
  FamilyMember,
  MedicationSchedule,
  Medicine,
} from "@/types/medical";
import { summarize30dLogs } from "./intake-features";

function mapMlClusterCode(rawCode: string): BehaviorClusterCode {
  if (rawCode === "stable") return "stable";
  if (rawCode === "noon_forgetter" || rawCode === "weekend_skipper") return "weekend_drift";
  return "evening_risk";
}

/** Gọi song song mô hình hành vi & dự báo quên cữ dựa trên nhật ký intake_logs thực tế. */
export function useCareMlEnrichment(
  members: FamilyMember[],
  schedules: MedicationSchedule[],
  medicines: Medicine[],
  recentLogs: DbIntakeLog[],
) {
  const [clusterMap, setClusterMap] = React.useState<Record<string, FamilyMember["cluster"]>>({});
  const [doseRiskMap, setDoseRiskMap] = React.useState<
    Record<string, { percent: number; reminder?: string; reason?: string }>
  >({});

  const memberKey = members.map((m) => `${m.id}:${m.age}`).join("|");
  const scheduleKey = schedules.map((s) => `${s.id}:${s.status}`).join("|");
  const medicinesCount = medicines.length;
  const logsKey = recentLogs.slice(0, 60).map((l) => `${l.id}:${l.status}`).join("|");

  const latestRef = React.useRef({ members, schedules, recentLogs });
  React.useEffect(() => {
    latestRef.current = { members, schedules, recentLogs };
  }, [members, schedules, recentLogs]);

  React.useEffect(() => {
    const curMembers = latestRef.current.members;
    const curLogs = latestRef.current.recentLogs;
    if (curMembers.length === 0) return;
    let active = true;
    const nowMs = Date.now();

    const enrich = async () => {
      const nextClusters: Record<string, FamilyMember["cluster"]> = {};
      await Promise.all(
        curMembers.map(async (m) => {
          const stats = summarize30dLogs(m.id, curLogs, nowMs);
          try {
            const [clsRes, adhRes] = await Promise.all([
              fetch("/api/ml/cluster-behavior", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ member_name: m.shortName, ...stats }),
              }),
              fetch("/api/ml/predict-adherence", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  member_name: m.shortName,
                  age: m.age || 45,
                  gender: m.gender === "male" ? "Male" : "Female",
                  num_medications: Math.max(1, medicinesCount),
                  number_diagnoses: Math.max(1, m.chronicConditions.length),
                }),
              }),
            ]);
            if (clsRes.ok) {
              const cls = (await clsRes.json()) as {
                cluster_code: string;
                cluster_label_vi: string;
                summary_vi: string;
                adherence_rate_pct: number;
              };
              const adh = adhRes.ok
                ? ((await adhRes.json()) as { non_adherent_risk_percent?: number })
                : null;
              const adhNote =
                adh?.non_adherent_risk_percent !== undefined
                  ? ` Mức cần nhắc uống đều: ${adh.non_adherent_risk_percent}%.`
                  : "";
              nextClusters[m.id] = {
                code: mapMlClusterCode(cls.cluster_code),
                label: cls.cluster_label_vi,
                adherenceRate: Math.round(cls.adherence_rate_pct),
                summary: `${cls.summary_vi}${adhNote}`,
              };
            }
          } catch {
            // Giữ fallback nếu máy chủ suy luận chưa bật
          }
        }),
      );
      if (active && Object.keys(nextClusters).length > 0) setClusterMap(nextClusters);
    };

    void enrich();
    return () => {
      active = false;
    };
  }, [memberKey, medicinesCount, logsKey]);

  React.useEffect(() => {
    const curSchedules = latestRef.current.schedules;
    const curMembers = latestRef.current.members;
    const curLogs = latestRef.current.recentLogs;
    const pending = curSchedules.filter((s) => s.status === "pending").slice(0, 8);
    if (pending.length === 0) return;
    let active = true;
    const now = new Date();
    const nowMs = now.getTime();
    const dow = (now.getDay() + 6) % 7;
    const isWeekend = dow >= 5 ? 1 : 0;

    const runDoseMl = async () => {
      const nextRisks: Record<string, { percent: number; reminder?: string; reason?: string }> = {};
      await Promise.all(
        pending.map(async (sch) => {
          const m = curMembers.find((x) => x.id === sch.memberId);
          const stats = summarize30dLogs(sch.memberId, curLogs, nowMs);
          try {
            const res = await fetch("/api/ml/predict-next-dose", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                member_name: m?.shortName ?? sch.memberName,
                time_slot: sch.timeLabel,
                time_label: sch.timeLabel,
                is_weekend: isWeekend,
                day_of_week: dow,
                age: m?.age || 50,
                num_daily_meds: Math.max(1, curSchedules.filter((x) => x.memberId === sch.memberId).length),
                chronic_condition: m?.chronicConditions[0] ?? "Tăng huyết áp",
                prev_dose_missed: stats.prev_dose_missed,
                consecutive_missed_streak: stats.consecutive_missed_streak,
                rolling_miss_rate_3d: stats.rolling_miss_rate_3d,
                rolling_miss_rate_7d: stats.rolling_miss_rate_7d,
                rolling_miss_rate_14d: stats.rolling_miss_rate_14d,
              }),
            });
            if (res.ok) {
              const d = (await res.json()) as {
                missed_risk_percent: number;
                plain_reminder_vi?: string;
                top_factors_vi?: string[];
              };
              nextRisks[sch.id] = {
                percent: Math.round(d.missed_risk_percent),
                reminder: d.plain_reminder_vi,
                reason: d.top_factors_vi?.[0],
              };
            }
          } catch {
            // Giữ fallback
          }
        }),
      );
      if (active && Object.keys(nextRisks).length > 0) setDoseRiskMap(nextRisks);
    };

    void runDoseMl();
    return () => {
      active = false;
    };
  }, [scheduleKey, logsKey]);

  const enrichedMembers = React.useMemo(
    () =>
      members.map((m) =>
        clusterMap[m.id]
          ? { ...m, habitLabel: clusterMap[m.id].label, cluster: clusterMap[m.id] }
          : m,
      ),
    [members, clusterMap],
  );

  const enrichedSchedules = React.useMemo(
    () =>
      schedules.map((s) =>
        doseRiskMap[s.id]
          ? {
              ...s,
              missedDoseRiskPercent: doseRiskMap[s.id].percent,
              plainReminder: doseRiskMap[s.id].reminder ?? s.plainReminder,
              riskReason: doseRiskMap[s.id].reason ?? s.riskReason,
            }
          : s,
      ),
    [schedules, doseRiskMap],
  );

  return { members: enrichedMembers, schedules: enrichedSchedules };
}
