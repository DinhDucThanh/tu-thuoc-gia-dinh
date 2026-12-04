import Link from "next/link";
import { AlertTriangle, Clock, HeartPulse, Pencil, Printer, UserPlus } from "lucide-react";
import { FamilyPortrait } from "@/components/illustrations/FamilyPortrait";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BehaviorClusterCode, FamilyMember } from "@/types/medical";

interface FamilyHealthLedgerProps {
  members: FamilyMember[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAddMember: () => void;
  onEditMember: (member: FamilyMember) => void;
}

function getHabitPillStyle(code: BehaviorClusterCode): string {
  if (code === "stable") return "bg-[#E6EFE9] text-[#1B4332]";
  if (code === "evening_risk") return "bg-[#FDF2F2] text-[#8A1515]";
  if (code === "weekend_drift") return "bg-[#FBF0EA] text-[#9A3D1C]";
  return "bg-[#EFECE4] text-[#14281D]";
}

/** Danh bạ hồ sơ sức khỏe gia đình với nút thêm/sửa thành viên thật từ Supabase. */
export function FamilyHealthLedger({
  members,
  selectedId,
  onSelect,
  onAddMember,
  onEditMember,
}: FamilyHealthLedgerProps) {
  return (
    <aside className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-serif text-[19px] font-semibold text-[#14281D]">
            Hồ sơ sức khỏe gia đình
          </h2>
          <p className="mt-0.5 text-[13px] text-[#425449]">
            Chạm thành viên để hỏi thuốc hoặc sửa hồ sơ.
          </p>
        </div>
        <Button
          type="button"
          onClick={onAddMember}
          className="min-h-[38px] shrink-0 rounded-xl bg-[#1B4332] px-3 text-[13px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Thêm
        </Button>
      </div>

      {members.length === 0 ? (
        <div className="surface-apothecary space-y-2.5 rounded-[18px] p-5 text-center">
          <p className="font-serif text-[17px] font-semibold text-[#14281D]">
            Chưa có thành viên nào
          </p>
          <p className="text-[13px] text-[#425449]">
            Bấm nút &ldquo;Thêm&rdquo; ở trên để tạo hồ sơ dị ứng và bệnh nền đầu tiên.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((member) => {
            const active = member.id === selectedId;
            return (
              <div
                key={member.id}
                className={cn(
                  "surface-apothecary space-y-2.5 overflow-hidden rounded-[18px] p-4 transition-all",
                  active
                    ? "ring-2 ring-[#1B4332] shadow-[0_10px_22px_-12px_rgba(20,40,29,0.22)]"
                    : "hover:bg-[#EFECE4]/50",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(member.id)}
                  aria-pressed={active}
                  className="flex w-full items-center gap-3 text-left"
                >
                  <FamilyPortrait
                    memberId={member.id}
                    name={member.name}
                    relationship={member.relationship}
                    age={member.age}
                    gender={member.gender}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-[16px] font-semibold leading-snug text-[#14281D]">
                      {member.name}
                    </p>
                    <p className="mt-0.5 text-[13px] text-[#425449]">
                      {member.relationship}
                      {member.age > 0 ? `, ${member.age} tuổi` : ""}
                      {member.weightKg ? `, nặng ${member.weightKg} kg` : ""}
                    </p>
                  </div>
                </button>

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
                      {member.chronicConditions.length > 0
                        ? member.chronicConditions.join(", ")
                        : "Không có"}
                    </span>
                  </div>

                  {member.notes ? (
                    <p className="text-[12px] leading-relaxed text-[#425449]">
                      {member.notes}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-[#E3DDD2] pt-2.5">
                  <Link
                    href={`/print-summary?member=${encodeURIComponent(member.id)}`}
                    aria-label={`In phiếu khám cho ${member.name}`}
                    className="inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#E6EFE9] px-2.5 text-[12px] font-semibold text-[#1B4332] hover:bg-[#D5E5DB]"
                  >
                    <Printer className="h-3.5 w-3.5 shrink-0" />
                    Phiếu khám
                  </Link>
                  <button
                    type="button"
                    onClick={() => onEditMember(member)}
                    aria-label={`Sửa hồ sơ ${member.name}`}
                    className="inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#EFECE4] px-2.5 text-[12px] font-semibold text-[#14281D] hover:bg-[#E3DDD2]"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    Sửa
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
