import { AlertTriangle, Clock, HeartPulse, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { BehaviorClusterCode, FamilyMember } from "@/types/medical";

interface MemberHealthListProps {
  members: FamilyMember[];
  selectedId: string;
  onSelect: (id: string) => void;
}

function getHabitBadgeVariant(code: BehaviorClusterCode) {
  if (code === "stable") return "success";
  if (code === "evening_risk") return "destructive";
  if (code === "weekend_drift") return "warning";
  return "teal";
}

/** Thẻ hồ sơ sức khỏe gia đình chữ 16px, khoảng cách giữa thẻ ≥ 20px. */
export function MemberHealthList({
  members,
  selectedId,
  onSelect,
}: MemberHealthListProps) {
  return (
    <aside className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">
          Hồ sơ sức khỏe gia đình
        </h2>
        <p className="mt-0.5 text-base text-[#334155]">
          Chạm vào tên để hỏi thuốc riêng cho người đó.
        </p>
      </div>

      <div className="space-y-5">
        {members.map((member) => {
          const active = member.id === selectedId;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelect(member.id)}
              className={cn(
                "w-full space-y-3 rounded-2xl border bg-white p-5 text-left shadow-sm transition-colors",
                active
                  ? "border-[#0F766E] border-l-4 border-l-[#0F766E]"
                  : "border-[#CBD5E1] hover:border-[#0F766E]",
              )}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F766E]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-bold text-[#0F172A]">{member.name}</p>
                  <p className="text-base text-[#334155]">
                    {member.relationship} · {member.age} tuổi
                    {member.weightKg ? ` · ${member.weightKg} kg` : ""}
                  </p>
                </div>
              </div>

              <Badge variant={getHabitBadgeVariant(member.cluster.code)}>
                <Clock className="h-4 w-4" />
                {member.habitLabel}
              </Badge>

              <div className="space-y-2 border-t border-slate-200 pt-3 text-base">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#DC2626]">
                    <AlertTriangle className="h-4 w-4" />
                    Dị ứng:
                  </span>
                  {member.allergies.length > 0 ? (
                    member.allergies.map((item) => (
                      <Badge key={item} variant="destructive">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <span className="font-semibold text-emerald-700">Không có</span>
                  )}
                </div>

                <div className="flex flex-wrap items-start gap-1.5">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                    <HeartPulse className="mt-0.5 h-4 w-4 text-[#0F766E]" />
                    Bệnh nền:
                  </span>
                  <span className="text-[#334155]">
                    {member.chronicConditions.join(", ")}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
