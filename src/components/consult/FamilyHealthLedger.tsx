import { AlertTriangle, Clock, HeartPulse } from "lucide-react";
import { FamilyPortrait } from "@/components/illustrations/FamilyPortrait";
import { cn } from "@/lib/utils";
import type { BehaviorClusterCode, FamilyMember } from "@/types/medical";

interface FamilyHealthLedgerProps {
  members: FamilyMember[];
  selectedId: string;
  onSelect: (id: string) => void;
}

function getHabitPillStyle(code: BehaviorClusterCode): string {
  if (code === "stable") return "bg-[#E6EFE9] text-[#1B4332]";
  if (code === "evening_risk") return "bg-[#FDF2F2] text-[#8A1515]";
  if (code === "weekend_drift") return "bg-[#FBF0EA] text-[#9A3D1C]";
  return "bg-[#EFECE4] text-[#14281D]";
}

/** Danh bạ hồ sơ sức khỏe gia đình với chân dung, dị ứng và thói quen uống thuốc. */
export function FamilyHealthLedger({
  members,
  selectedId,
  onSelect,
}: FamilyHealthLedgerProps) {
  return (
    <aside className="space-y-3">
      <div>
        <h2 className="font-serif text-[19px] font-semibold text-[#14281D]">
          Hồ sơ sức khỏe gia đình
        </h2>
        <p className="mt-0.5 text-[13px] text-[#425449]">
          Chạm vào một thành viên để đặt câu hỏi theo hồ sơ riêng.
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
              aria-pressed={active}
              className={cn(
                "surface-apothecary w-full space-y-2.5 rounded-[18px] p-4 text-left transition-all",
                active
                  ? "ring-2 ring-[#1B4332] shadow-[0_10px_22px_-12px_rgba(20,40,29,0.22)]"
                  : "hover:bg-[#EFECE4]/50",
              )}
            >
              <div className="flex items-center gap-3">
                <FamilyPortrait memberId={member.id} size="md" />
                <div>
                  <p className="font-serif text-[16px] font-semibold text-[#14281D]">
                    {member.name}
                  </p>
                  <p className="text-[13px] text-[#425449]">
                    {member.relationship}, {member.age} tuổi
                    {member.weightKg ? `, nặng ${member.weightKg} kg` : ""}
                  </p>
                </div>
              </div>

              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-bold",
                  getHabitPillStyle(member.cluster.code),
                )}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {member.habitLabel}
              </span>

              <div className="space-y-1.5 border-t border-[#E3DDD2] pt-2.5 text-[13px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-bold text-[#B91C1C]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Dị ứng:
                  </span>
                  {member.allergies.length > 0 ? (
                    <span className="font-bold text-[#8A1515]">
                      {member.allergies.join(", ")}
                    </span>
                  ) : (
                    <span className="font-semibold text-[#1B4332]">
                      Không ghi nhận
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-start gap-1.5">
                  <span className="inline-flex items-center gap-1 font-bold text-[#14281D]">
                    <HeartPulse className="mt-0.5 h-3.5 w-3.5 text-[#1B4332]" />
                    Bệnh nền:
                  </span>
                  <span className="text-[#425449]">
                    {member.chronicConditions.join(", ")}
                  </span>
                </div>

                <p className="text-[12px] leading-relaxed text-[#425449]">
                  {member.notes}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
