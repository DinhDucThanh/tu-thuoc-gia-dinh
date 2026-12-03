import { Sparkles } from "lucide-react";
import type { FamilyMember } from "@/types/medical";

interface DailyProgressRingProps {
  member: FamilyMember;
  takenCount: number;
  totalCount: number;
}

/** Vòng tròn tiến độ uống thuốc trong ngày kèm ghi chú chăm sóc dễ đọc. */
export function DailyProgressRing({
  member,
  takenCount,
  totalCount,
}: DailyProgressRingProps) {
  const ratio = totalCount > 0 ? takenCount / totalCount : 1;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);
  const allDone = totalCount > 0 && takenCount >= totalCount;

  return (
    <section className="surface-apothecary rounded-[22px] p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <div className="relative flex h-[84px] w-[84px] shrink-0 items-center justify-center">
          <svg
            width="84"
            height="84"
            viewBox="0 0 84 84"
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="#EFECE4"
              strokeWidth="8"
            />
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke={takenCount === 0 ? "#C85A32" : "#1B4332"}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[19px] font-bold leading-none tabular-nums text-[#14281D]">
              {takenCount}/{totalCount}
            </span>
            <span className="mt-0.5 text-[11px] font-semibold text-[#425449]">
              cữ thuốc
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <h2 className="font-serif text-[18px] font-semibold text-[#14281D]">
            Tiến độ hôm nay
          </h2>
          <p className="text-[14px] text-[#425449]">
            {allDone ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B4332]">
                <Sparkles className="h-4 w-4 text-[#C85A32]" />
                Hoàn thành trọn vẹn hôm nay
              </span>
            ) : (
              <>
                {member.shortName} đã uống{" "}
                <strong className="text-[#14281D]">{takenCount}</strong> trên{" "}
                <strong className="text-[#14281D]">{totalCount}</strong> cữ
              </>
            )}
          </p>
          <p className="text-[13px] leading-relaxed text-[#425449]">
            {member.notes}
          </p>
        </div>
      </div>
    </section>
  );
}
