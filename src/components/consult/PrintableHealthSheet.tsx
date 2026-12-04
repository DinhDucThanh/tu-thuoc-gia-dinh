"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertOctagon, ArrowLeft, Printer } from "lucide-react";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import { Button } from "@/components/ui/button";
import { useCabinetDdiAlerts } from "@/lib/ml/use-cabinet-ddi";
import { MEDICAL_DISCLAIMER } from "@/lib/mock-data/knowledge-data";
import { formatDateVN } from "@/lib/mock-data/medicines-data";

function formatGenderVi(g?: "male" | "female" | "other" | null): string {
  if (g === "male") return "Nam";
  if (g === "female") return "Nữ";
  if (g === "other") return "Khác";
  return "Chưa ghi";
}

/** Mẫu phiếu tóm tắt thuốc, lịch uống và dị ứng chuẩn A4 để in hoặc lưu PDF mang đi khám. */
export function PrintableHealthSheet() {
  const searchParams = useSearchParams();
  const paramMember = searchParams.get("member");
  const { members, selectedMember, setSelectedMemberId, schedules, medicines, todayIso, loading } =
    useFamilyCare();

  const member = members.find((m) => m.id === paramMember) ?? selectedMember;
  const memberDoses = member ? schedules.filter((s) => s.memberId === member.id) : [];
  const safetyPairs = useCabinetDdiAlerts(medicines, member);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-[15px] font-semibold text-[#425449]">
        Đang chuẩn bị phiếu tóm tắt mang đi khám...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DDD2] bg-[#FFFDF9] p-3.5 shadow-sm print:hidden">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/family"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E3DDD2] bg-[#F7F5F0] px-3.5 text-[14px] font-semibold text-[#14281D] hover:bg-[#EFECE4]"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </Link>

          {members.length > 1 ? (
            <select
              aria-label="Chọn thành viên in phiếu khám"
              value={member?.id ?? ""}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#E3DDD2] bg-[#F7F5F0] px-3 text-[14px] font-semibold text-[#14281D]"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.relationship})
                </option>
              ))}
            </select>
          ) : null}
        </div>

        <Button
          type="button"
          onClick={() => window.print()}
          className="min-h-[42px] rounded-xl bg-[#1B4332] px-5 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
        >
          <Printer className="h-4 w-4" />
          In / Lưu PDF (A4)
        </Button>
      </div>

      <article className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 text-[#0F172A] shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#0F172A] pb-3.5">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-[#0F766E]">
              Tủ Thuốc Gia Đình · Hồ sơ mang đi khám bác sĩ
            </p>
            <h1 className="mt-1 font-serif text-[22px] font-bold text-[#0F172A]">
              PHIẾU TÓM TẮT THUỐC &amp; DỊ ỨNG MANG ĐI KHÁM
            </h1>
          </div>
          <div className="text-right text-[13px] text-[#334155]">
            <p>Ngày lập phiếu: <strong>{formatDateVN(todayIso)}</strong></p>
            <p>Số thuốc trong tủ: <strong>{medicines.length} loại</strong></p>
          </div>
        </header>

        {member ? (
          <section className="grid gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:grid-cols-2">
            <div className="space-y-1 text-[14px]">
              <p>Họ và tên: <strong className="text-[16px]">{member.name}</strong></p>
              <p>Quan hệ: <strong>{member.relationship}</strong> · Giới tính: <strong>{formatGenderVi(member.gender)}</strong></p>
              <p>Tuổi: <strong>{member.age > 0 ? `${member.age} tuổi` : "Chưa ghi"}</strong>{member.weightKg ? ` · Cân nặng: ${member.weightKg} kg` : ""}</p>
            </div>
            <div className="space-y-2 text-[14px]">
              <div className="rounded-lg border-l-4 border-l-[#DC2626] bg-[#FEF2F2] px-3 py-2 text-[#991B1B]">
                <strong>Dị ứng thuốc / thành phần: </strong>
                {member.allergies.length > 0 ? member.allergies.join(", ") : "Chưa ghi nhận"}
              </div>
              <p><strong>Bệnh nền đang theo dõi: </strong>{member.chronicConditions.length > 0 ? member.chronicConditions.join(", ") : "Không có"}</p>
              {member.notes ? <p className="text-[13px] text-[#334155]"><strong>Ghi chú: </strong>{member.notes}</p> : null}
            </div>
          </section>
        ) : (
          <p className="text-[14px] text-[#334155]">Chưa chọn thành viên gia đình cụ thể.</p>
        )}

        <section className="space-y-2">
          <h2 className="text-[16px] font-bold text-[#0F172A]">1. Lịch uống thuốc hằng ngày ({memberDoses.length} cữ)</h2>
          {memberDoses.length === 0 ? (
            <p className="text-[13px] text-[#475569]">Thành viên này chưa có lịch uống thuốc hằng ngày được thiết lập.</p>
          ) : (
            <table className="w-full border-collapse border border-[#CBD5E1] text-left text-[13px]">
              <thead className="bg-[#F1F5F9]">
                <tr>
                  <th className="border border-[#CBD5E1] px-2.5 py-2">Giờ uống</th>
                  <th className="border border-[#CBD5E1] px-2.5 py-2">Tên thuốc</th>
                  <th className="border border-[#CBD5E1] px-2.5 py-2">Liều dùng</th>
                  <th className="border border-[#CBD5E1] px-2.5 py-2">Thời điểm ăn</th>
                  <th className="border border-[#CBD5E1] px-2.5 py-2">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {memberDoses.map((d) => (
                  <tr key={d.id}>
                    <td className="border border-[#CBD5E1] px-2.5 py-1.5 font-bold tabular-nums">{d.timeLabel}</td>
                    <td className="border border-[#CBD5E1] px-2.5 py-1.5 font-semibold">{d.medicineName}</td>
                    <td className="border border-[#CBD5E1] px-2.5 py-1.5">{d.dosageText}</td>
                    <td className="border border-[#CBD5E1] px-2.5 py-1.5">{d.mealRelation}</td>
                    <td className="border border-[#CBD5E1] px-2.5 py-1.5 text-[#334155]">{d.plainReminder || d.riskReason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-[16px] font-bold text-[#0F172A]">2. Thuốc hiện có trong tủ thuốc gia đình</h2>
          <table className="w-full border-collapse border border-[#CBD5E1] text-left text-[13px]">
            <thead className="bg-[#F1F5F9]">
              <tr>
                <th className="border border-[#CBD5E1] px-2.5 py-2">Tên thuốc</th>
                <th className="border border-[#CBD5E1] px-2.5 py-2">Hoạt chất chính</th>
                <th className="border border-[#CBD5E1] px-2.5 py-2">Công dụng</th>
                <th className="border border-[#CBD5E1] px-2.5 py-2">Còn lại</th>
                <th className="border border-[#CBD5E1] px-2.5 py-2">Hạn dùng</th>
              </tr>
            </thead>
            <tbody>
              {medicines.map((m) => (
                <tr key={m.id}>
                  <td className="border border-[#CBD5E1] px-2.5 py-1.5 font-semibold">{m.name}{m.strength ? ` (${m.strength})` : ""}</td>
                  <td className="border border-[#CBD5E1] px-2.5 py-1.5">{m.genericName || "—"}</td>
                  <td className="border border-[#CBD5E1] px-2.5 py-1.5">{m.mainPurpose}</td>
                  <td className="border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums">{m.quantity} {m.unit}</td>
                  <td className="border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums">{m.expiryDate ? formatDateVN(m.expiryDate) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {safetyPairs.length > 0 ? (
          <section className="space-y-2 rounded-xl border-l-4 border-l-[#DC2626] bg-[#FEF2F2] p-3.5 text-[#991B1B]">
            <h2 className="flex items-center gap-1.5 text-[15px] font-bold">
              <AlertOctagon className="h-4 w-4 shrink-0" />
              3. Cảnh báo thuốc dễ kỵ nhau cần hỏi bác sĩ trước khi uống chung
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-[13px]">
              {safetyPairs.map((item) => (
                <li key={item.id}>
                  <strong>{item.drugA} và {item.drugB}:</strong> {item.plainWarning}. {item.recommendation}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <footer className="border-t border-[#CBD5E1] pt-3 text-[12px] italic text-[#475569]">
          {MEDICAL_DISCLAIMER}
        </footer>
      </article>
    </div>
  );
}
