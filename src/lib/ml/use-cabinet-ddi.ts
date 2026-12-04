"use client";

import * as React from "react";
import { INITIAL_DDI_ALERTS } from "@/lib/mock-data/medicines-data";
import type { DdiAlert, FamilyMember, Medicine } from "@/types/medical";

/** Quét chéo ML #4 + phát hiện trùng hoạt chất ẩn cho toàn bộ tủ thuốc gia đình. */
export function useCabinetDdiAlerts(
  medicines: Medicine[],
  selectedMember: FamilyMember | null,
): DdiAlert[] {
  const [liveConflicts, setLiveConflicts] = React.useState<DdiAlert[] | null>(null);
  const medNamesKey = medicines.map((m) => m.name).join("|");
  const memberShort = selectedMember?.shortName;

  React.useEffect(() => {
    if (medicines.length < 2) return;
    let active = true;
    const controller = new AbortController();

    const runScan = async () => {
      try {
        const res = await fetch("/api/ml/predict-ddi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ drugs: medicines.map((m) => m.name), member_name: memberShort }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          duplicate_alerts?: { ingredient: string; drugs: string[]; warning_vi: string }[];
          ddi_alerts?: {
            drug_a: string;
            drug_b: string;
            severity_vi: DdiAlert["severity"];
            confidence_percent: number;
            mechanism_vi: string;
            recommendation_vi: string;
          }[];
        };
        if (!active) return;

        const mapped: DdiAlert[] = [
          ...(data.duplicate_alerts ?? []).map((dup, idx) => ({
            id: `dup-${idx}`,
            drugA: dup.drugs[0] ?? dup.ingredient,
            drugB: dup.drugs.slice(1).join(", ") || dup.ingredient,
            severity: "Nghiêm trọng" as const,
            confidencePercent: 100,
            plainWarning: dup.warning_vi,
            mechanism: dup.warning_vi,
            recommendation: "Không tự ý uống gộp nhiều thuốc chứa cùng hoạt chất.",
            affectedMembers: memberShort ? [memberShort] : [],
          })),
          ...(data.ddi_alerts ?? []).map((a, idx) => ({
            id: `ddi-${idx}`,
            drugA: a.drug_a,
            drugB: a.drug_b,
            severity: a.severity_vi,
            confidencePercent: Math.round(a.confidence_percent),
            plainWarning: `${a.mechanism_vi} (${a.severity_vi})`,
            mechanism: a.mechanism_vi,
            recommendation: a.recommendation_vi,
            affectedMembers: memberShort ? [memberShort] : [],
          })),
        ];
        setLiveConflicts(mapped);
      } catch {
        // Fallback nếu FastAPI chưa bật
      }
    };

    void runScan();
    return () => {
      active = false;
      controller.abort();
    };
  }, [medNamesKey, memberShort, medicines]);

  const namesLower = medicines.map((m) => m.name.toLowerCase());
  const fallbackConflicts = INITIAL_DDI_ALERTS.filter(
    (a) =>
      namesLower.some((n) => n.includes(a.drugA.split(" ")[0].toLowerCase())) &&
      namesLower.some((n) => n.includes(a.drugB.split(" ")[0].toLowerCase())),
  );

  if (medicines.length < 2) return [];
  return liveConflicts ?? fallbackConflicts;
}
