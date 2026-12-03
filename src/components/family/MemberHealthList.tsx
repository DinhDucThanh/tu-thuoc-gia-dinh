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

/** Danh sách thẻ sức khỏe gọn gàng bên cạnh khung hỏi đáp Dược sĩ. */
export function MemberHealthList({
  members,
  selectedId,
  onSelect,
}: MemberHealthListProps) {
  return (
    <aside className="space-y-3">
      <div>
        <h2 className="text-xl font-extrabold text-[#0F172A]">
          Hồ sơ sức khỏe gia đình
        </h2>
        <p className="text-base text-slate-600">
          Chạm vào tên để hỏi thuốc riêng cho người đó.
        </p>
      </div>

      <div className="space-y-3">
        {members.map((member) => {
          const active = member.id === selectedId;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelect(member.id)}
              className={cn(
                "w-full space-y-2.5 rounded-2xl border-2 bg-white p-4 text-left transition-colors",
                active
                  ? "border-[#0F766E] ring-2 ring-[#0F766E]/20"
                  : "border-[#CBD5E1] hover:border-[#0F766E]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-[#0F172A]">
                      {member.name}
                    </p>
                    <p className="text-sm text-slate-600">
                      {member.relationship} · {member.age} tuổi
                      {member.weightKg ? ` · ${member.weightKg} kg` : ""}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={getHabitBadgeVariant(member.cluster.code)}>
                  <Clock className="h-3.5 w-3.5" />
                  {member.habitLabel}
                </Badge>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-bold text-[#DC2626]">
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

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                    <HeartPulse className="h-4 w-4 text-[#0F766E]" />
                    Bệnh nền:
                  </span>
                  <span className="text-slate-700">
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
