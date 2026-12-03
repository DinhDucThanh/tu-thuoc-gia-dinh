import { AlertTriangle, Brain, HeartPulse, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { BehaviorClusterCode, FamilyMember } from "@/types/medical";

interface FamilyMemberCardProps {
  member: FamilyMember;
  selected: boolean;
  onSelect: (id: string) => void;
}

function getClusterBadgeVariant(code: BehaviorClusterCode) {
  if (code === "stable") return "success";
  if (code === "evening_risk") return "destructive";
  if (code === "weekend_drift") return "warning";
  return "teal";
}

/** Thẻ hồ sơ thành viên kèm dị ứng, bệnh nền và huy hiệu Nhóm hành vi ML #3. */
export function FamilyMemberCard({
  member,
  selected,
  onSelect,
}: FamilyMemberCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(member.id)}
      className={cn(
        "flex w-full flex-col justify-between rounded-2xl border p-4 text-left shadow-xs transition-all",
        selected
          ? "border-teal-600 bg-teal-50/40 ring-2 ring-teal-500/20"
          : "border-teal-100 bg-white hover:border-teal-300",
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{member.name}</h3>
              <p className="text-xs text-slate-500">
                {member.relationship} · {member.age} tuổi
                {member.weightKg ? ` · ${member.weightKg} kg` : ""}
              </p>
            </div>
          </div>
          <Badge variant={getClusterBadgeVariant(member.cluster.code)}>
            <Brain className="h-3 w-3" />
            {member.cluster.label}
          </Badge>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500">Độ tuân thủ ước tính (ML #3)</span>
            <span className="font-semibold text-teal-700">
              {member.cluster.adherenceRate}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-teal-600"
              style={{ width: `${member.cluster.adherenceRate}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
              <AlertTriangle className="h-3 w-3" />
              Dị ứng:
            </span>
            {member.allergies.length > 0 ? (
              member.allergies.map((item) => (
                <Badge key={item} variant="destructive" className="text-[11px]">
                  {item}
                </Badge>
              ))
            ) : (
              <Badge variant="success" className="text-[11px]">
                Không có
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
              <HeartPulse className="h-3 w-3 text-teal-600" />
              Bệnh nền:
            </span>
            {member.chronicConditions.map((cond) => (
              <Badge key={cond} variant="outline" className="text-[11px]">
                {cond}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        {member.cluster.summary}
      </p>
    </button>
  );
}
