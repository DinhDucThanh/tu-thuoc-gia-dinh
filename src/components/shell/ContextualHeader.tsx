"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, GraduationCap, ShieldAlert, UserPlus } from "lucide-react";
import { FamilyPortrait } from "@/components/illustrations/FamilyPortrait";
import { cn } from "@/lib/utils";
import { useFamilyCare } from "./FamilyCareContext";

const WEEKDAYS_VN = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

function formatEditorialDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS_VN[utc.getUTCDay()] ?? "Hôm nay";
  return `${weekday}, ${String(d).padStart(2, "0")} tháng ${String(m).padStart(2, "0")}, ${y}`;
}

/** Phần đầu trang theo ngữ cảnh: ngày thực tế, bộ chọn thành viên Supabase và dải dị ứng. */
export function ContextualHeader() {
  const pathname = usePathname();
  const isAcademicRoute = pathname.startsWith("/knowledge");
  const {
    members,
    selectedMember,
    setSelectedMemberId,
    todayIso,
    userEmail,
    loading,
  } = useFamilyCare();
  const todayLabel = formatEditorialDate(todayIso);

  return (
    <header className="space-y-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#FFFDF9] shadow-[0_8px_18px_-8px_rgba(20,40,29,0.5)] transition-transform group-hover:scale-[1.03]">
            <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
              <path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7V6Z" fill="#FFFDF9" />
              <circle cx="24" cy="8" r="3" fill="#C85A32" />
            </svg>
          </div>
          <div>
            <span className="block font-serif text-[20px] font-semibold leading-tight tracking-tight text-[#14281D] sm:text-[22px]">
              Tủ Thuốc Gia Đình
            </span>
            <span className="block text-[13px] font-medium text-[#425449]">
              {todayLabel}
              {userEmail ? ` · ${userEmail}` : ""}
            </span>
          </div>
        </Link>

        {isAcademicRoute ? (
          <div className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-full bg-[#EFECE4] px-3.5 py-1.5 text-[13px] font-semibold text-[#14281D] md:self-auto">
            <GraduationCap className="h-4 w-4 text-[#1B4332]" />
            <span>Báo cáo kỹ thuật · Dành cho Hội đồng đánh giá</span>
          </div>
        ) : loading ? (
          <div className="inline-flex min-h-[40px] items-center rounded-full bg-[#EFECE4] px-3.5 py-1.5 text-[13px] font-medium text-[#425449]">
            Đang tải thành viên...
          </div>
        ) : members.length === 0 ? (
          <Link
            href="/family"
            className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-full bg-[#FBF0EA] px-4 py-1.5 text-[13px] font-bold text-[#9A3D1C] transition-colors hover:bg-[#F5E0D4] md:self-auto"
          >
            <UserPlus className="h-4 w-4" />
            <span>Thêm thành viên đầu tiên</span>
          </Link>
        ) : (
          <div
            role="group"
            aria-label="Chọn thành viên gia đình"
            className="flex flex-wrap gap-2"
          >
            {members.map((member) => {
              const active = member.id === selectedMember?.id;
              const hasAllergy = member.allergies.length > 0;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedMemberId(member.id)}
                  aria-pressed={active}
                  className={cn(
                    "relative flex min-h-[40px] items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] font-semibold transition-all",
                    active
                      ? "bg-[#14281D] text-[#FFFDF9] shadow-[0_8px_18px_-8px_rgba(20,40,29,0.45)]"
                      : "surface-apothecary text-[#14281D] hover:bg-[#EFECE4]",
                  )}
                >
                  <FamilyPortrait
                    memberId={member.id}
                    name={member.name}
                    relationship={member.relationship}
                    age={member.age}
                    gender={member.gender}
                    size="sm"
                  />
                  <span>{member.shortName}</span>
                  {hasAllergy ? (
                    <span
                      title={`Có dị ứng: ${member.allergies.join(", ")}`}
                      className={cn(
                        "h-2 w-2 rounded-full",
                        active ? "bg-[#F87171]" : "bg-[#B91C1C]",
                      )}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!isAcademicRoute && selectedMember ? (
        selectedMember.allergies.length > 0 ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2 text-[14px] text-[#8A1515] shadow-[0_4px_14px_-10px_rgba(185,28,28,0.22)]"
          >
            <div className="flex items-center gap-2 font-bold">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#B91C1C]" />
              <span>Dị ứng cần tránh của {selectedMember.shortName}:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedMember.allergies.map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-[#B91C1C] px-2.5 py-0.5 text-[12px] font-bold text-[#FFFDF9]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl bg-[#EFECE4]/85 px-3.5 py-2 text-[13px] text-[#425449]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B4332]" />
            <span>
              <strong className="font-semibold text-[#14281D]">
                {selectedMember.shortName}
              </strong>{" "}
              chưa ghi nhận dị ứng thuốc
              {selectedMember.chronicConditions.length > 0
                ? ` — Đang theo dõi: ${selectedMember.chronicConditions.join(", ")}`
                : ""}
            </span>
          </div>
        )
      ) : null}
    </header>
  );
}
