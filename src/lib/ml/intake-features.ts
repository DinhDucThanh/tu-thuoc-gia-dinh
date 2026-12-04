import type { DbIntakeLog } from "@/lib/supabase/care-mappers";

export interface Intake30dSummary {
  adherence_rate_30d: number;
  delayed_rate_30d: number;
  morning_miss_rate: number;
  noon_miss_rate: number;
  evening_miss_rate: number;
  weekday_miss_rate: number;
  weekend_miss_rate: number;
  max_missed_streak_30d: number;
  consecutive_missed_streak: number;
  cascade_miss_rate: number;
  rolling_miss_rate_3d: number;
  rolling_miss_rate_7d: number;
  rolling_miss_rate_14d: number;
  prev_dose_missed: number;
}

function isMissedStatus(status: string): boolean {
  return status === "missed" || status === "skipped";
}

function getLogTimestampMs(log: DbIntakeLog): number {
  const raw = log.scheduled_at || log.taken_at;
  const ms = new Date(raw).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function resolveLogSlot(log: DbIntakeLog): "morning" | "noon" | "evening" {
  const slotMatch = log.notes?.match(/slot:(\d{1,2}):\d{2}/);
  let hour: number | null = slotMatch ? Number(slotMatch[1]) : null;
  if (hour === null || Number.isNaN(hour)) {
    const dt = new Date(log.scheduled_at || log.taken_at);
    hour = Number.isNaN(dt.getTime()) ? 12 : dt.getHours();
  }
  if (hour < 11) return "morning";
  if (hour < 16) return "noon";
  return "evening";
}

function calcMissRate(items: DbIntakeLog[], fallback: number): number {
  if (items.length === 0) return fallback;
  const miss = items.filter((l) => isMissedStatus(l.status)).length;
  return miss / items.length;
}

/** Tính đầy đủ các đặc trưng hành vi uống thuốc 30 ngày thực tế từ bảng intake_logs. */
export function summarize30dLogs(
  memberId: string,
  logs: DbIntakeLog[],
  nowMs: number,
): Intake30dSummary {
  const mLogs = logs.filter((l) => l.family_member_id === memberId);
  if (mLogs.length === 0) {
    return {
      adherence_rate_30d: 0.9,
      delayed_rate_30d: 0.05,
      morning_miss_rate: 0.06,
      noon_miss_rate: 0.1,
      evening_miss_rate: 0.12,
      weekday_miss_rate: 0.08,
      weekend_miss_rate: 0.14,
      max_missed_streak_30d: 0,
      consecutive_missed_streak: 0,
      cascade_miss_rate: 0.0,
      rolling_miss_rate_3d: 0.0,
      rolling_miss_rate_7d: 0.0,
      rolling_miss_rate_14d: 0.0,
      prev_dose_missed: 0,
    };
  }

  const chronological = [...mLogs].sort((a, b) => getLogTimestampMs(a) - getLogTimestampMs(b));
  const total = chronological.length;
  const takenCount = chronological.filter((l) => l.status === "taken").length;
  const baseMissRate = (total - takenCount) / total;
  const adherence = Math.max(0.05, takenCount / total);

  const scheduledLogs = chronological.filter((l) => Boolean(l.scheduled_at));
  let delayedRate = 0.05;
  if (scheduledLogs.length > 0) {
    const delayed = scheduledLogs.filter((l) => {
      if (l.status !== "taken" || !l.scheduled_at) return false;
      const diffMs = new Date(l.taken_at).getTime() - new Date(l.scheduled_at).getTime();
      return diffMs > 30 * 60_000;
    }).length;
    delayedRate = delayed / total;
  }

  const morningLogs = chronological.filter((l) => resolveLogSlot(l) === "morning");
  const noonLogs = chronological.filter((l) => resolveLogSlot(l) === "noon");
  const eveningLogs = chronological.filter((l) => resolveLogSlot(l) === "evening");

  const weekdayLogs = chronological.filter((l) => {
    const day = new Date(getLogTimestampMs(l)).getDay();
    return day >= 1 && day <= 5;
  });
  const weekendLogs = chronological.filter((l) => {
    const day = new Date(getLogTimestampMs(l)).getDay();
    return day === 0 || day === 6;
  });

  let maxStreak = 0;
  let curStreak = 0;
  let missedAfterFirst = 0;
  let cascadeHits = 0;

  for (let i = 0; i < chronological.length; i += 1) {
    const missed = isMissedStatus(chronological[i].status);
    if (missed) {
      curStreak += 1;
      if (curStreak > maxStreak) maxStreak = curStreak;
      if (i > 0) {
        missedAfterFirst += 1;
        if (isMissedStatus(chronological[i - 1].status)) cascadeHits += 1;
      }
    } else {
      curStreak = 0;
    }
  }

  const lastLog = chronological[chronological.length - 1];
  const prevMissed = lastLog && isMissedStatus(lastLog.status) ? 1 : 0;
  const cascadeRate = missedAfterFirst > 0 ? cascadeHits / missedAfterFirst : 0.0;

  const missInDays = (days: number) => {
    const cutoff = nowMs - days * 86_400_000;
    const sub = chronological.filter((l) => getLogTimestampMs(l) >= cutoff);
    return calcMissRate(sub, baseMissRate);
  };

  return {
    adherence_rate_30d: Number(adherence.toFixed(3)),
    delayed_rate_30d: Number(delayedRate.toFixed(3)),
    morning_miss_rate: Number(calcMissRate(morningLogs, baseMissRate).toFixed(3)),
    noon_miss_rate: Number(calcMissRate(noonLogs, baseMissRate).toFixed(3)),
    evening_miss_rate: Number(calcMissRate(eveningLogs, baseMissRate).toFixed(3)),
    weekday_miss_rate: Number(calcMissRate(weekdayLogs, baseMissRate).toFixed(3)),
    weekend_miss_rate: Number(calcMissRate(weekendLogs, baseMissRate).toFixed(3)),
    max_missed_streak_30d: maxStreak,
    consecutive_missed_streak: curStreak,
    cascade_miss_rate: Number(cascadeRate.toFixed(3)),
    rolling_miss_rate_3d: Number(missInDays(3).toFixed(3)),
    rolling_miss_rate_7d: Number(missInDays(7).toFixed(3)),
    rolling_miss_rate_14d: Number(missInDays(14).toFixed(3)),
    prev_dose_missed: prevMissed,
  };
}
