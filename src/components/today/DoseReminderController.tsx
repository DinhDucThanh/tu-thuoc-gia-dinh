"use client";

import * as React from "react";
import { Bell, BellOff, BellRing, CheckCircle2, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FamilyMember, MedicationSchedule } from "@/types/medical";

const REMINDER_STORAGE_KEY = "ttgd_reminder_enabled";
const REMINDER_EVENT = "ttgd-reminder-pref-changed";

function subscribeReminderPref(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(REMINDER_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(REMINDER_EVENT, cb);
  };
}

function getReminderPrefSnapshot(): boolean {
  try {
    return window.localStorage.getItem(REMINDER_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.22;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  } catch {
    // Bỏ qua nếu trình duyệt chặn tự phát âm thanh
  }
}

const parseMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (Number.isFinite(h) ? h : 8) * 60 + (Number.isFinite(m) ? m : 0);
};

interface DoseReminderControllerProps {
  member: FamilyMember;
  doses: MedicationSchedule[];
  onMarkTaken: (doseId: string) => void;
}

/** Bộ nhắc giờ uống thuốc chủ động (chuông êm dịu + thông báo trình duyệt). */
export function DoseReminderController({ member, doses, onMarkTaken }: DoseReminderControllerProps) {
  const enabled = React.useSyncExternalStore(subscribeReminderPref, getReminderPrefSnapshot, () => false);
  const [dueDose, setDueDose] = React.useState<MedicationSchedule | null>(null);
  const alertedRef = React.useRef<Set<string>>(new Set());
  const pendingDoses = React.useMemo(() => doses.filter((d) => d.status === "pending"), [doses]);

  React.useEffect(() => {
    if (!enabled || pendingDoses.length === 0) return;
    const checkDue = () => {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const hit = pendingDoses.find((d) => {
        const diff = nowMins - parseMinutes(d.timeLabel);
        return diff >= -5 && diff <= 15 && !alertedRef.current.has(d.id);
      });
      if (!hit) return;
      alertedRef.current.add(hit.id);
      setDueDose(hit);
      playGentleChime();
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(`Đến giờ uống thuốc của ${member.shortName}`, {
            body: `${hit.timeLabel} — ${hit.medicineName} (${hit.dosageText}, ${hit.mealRelation.toLowerCase()})`,
          });
        } catch {
          // Bỏ qua nếu thiết bị không hỗ trợ Notification API
        }
      }
    };
    checkDue();
    const id = window.setInterval(checkDue, 30_000);
    return () => window.clearInterval(id);
  }, [enabled, member.shortName, pendingDoses]);

  const toggleEnabled = async () => {
    const next = !enabled;
    try {
      window.localStorage.setItem(REMINDER_STORAGE_KEY, next ? "1" : "0");
      window.dispatchEvent(new Event(REMINDER_EVENT));
    } catch {
      // Bỏ qua lỗi lưu trữ cục bộ
    }
    if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        // Bỏ qua
      }
    }
    if (!next) setDueDose(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={enabled ? "default" : "outline"}
          onClick={() => void toggleEnabled()}
          className={
            enabled
              ? "min-h-[40px] rounded-xl bg-[#1B4332] px-3.5 text-[13px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
              : "min-h-[40px] rounded-xl border-[#1B4332]/30 bg-[#FFFDF9] px-3.5 text-[13px] font-bold text-[#1B4332] hover:bg-[#E6EFE9]"
          }
        >
          {enabled ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          {enabled ? "Đang bật nhắc giờ" : "Bật nhắc giờ"}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            playGentleChime();
            if (pendingDoses[0]) setDueDose(pendingDoses[0]);
          }}
          className="min-h-[40px] rounded-xl border-[#C85A32]/35 bg-[#FFFDF9] px-3.5 text-[13px] font-semibold text-[#9A3D1C] hover:bg-[#FBF0EA]"
        >
          <Volume2 className="h-4 w-4" />
          Thử chuông nhắc
        </Button>
      </div>

      {dueDose ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-l-4 border-l-[#B45309] bg-[#FFFBEB] px-4 py-3 text-[#78350F] shadow-sm">
          <div className="flex items-start gap-2.5">
            <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
            <div>
              <p className="text-[15px] font-bold text-[#78350F]">
                Đến giờ uống thuốc của {member.shortName}: {dueDose.medicineName} ({dueDose.timeLabel})
              </p>
              <p className="text-[13px]">Liều dùng: {dueDose.dosageText} · {dueDose.mealRelation}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={() => {
                onMarkTaken(dueDose.id);
                setDueDose(null);
              }}
              className="min-h-[38px] rounded-xl bg-[#1B4332] px-3.5 text-[13px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Tôi đã uống
            </Button>
            <button
              type="button"
              onClick={() => setDueDose(null)}
              aria-label="Ẩn thông báo nhắc giờ"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-[#78350F] hover:bg-[#FEF3C7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
