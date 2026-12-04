"use client";

import * as React from "react";
import { FamilyPortrait } from "@/components/illustrations/FamilyPortrait";
import { ApothecaryDialog } from "@/components/ui/apothecary-dialog";
import { ApothecaryInput, ApothecaryTextarea } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { computeAgeFromDob, inferGenderFromRelationship } from "@/lib/consult/portrait-resolver";
import type { FamilyMember, FamilyMemberDraft } from "@/types/medical";

interface MemberFormModalProps {
  open: boolean;
  onClose: () => void;
  initialMember?: FamilyMember | null;
  todayIso?: string;
  onSave: (draft: FamilyMemberDraft) => Promise<void>;
}

const parseList = (raw: string) => raw.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);

/** Hộp thoại thêm mới hoặc chỉnh sửa hồ sơ sức khỏe thành viên gia đình. */
export function MemberFormModal({ open, onClose, initialMember, todayIso, onSave }: MemberFormModalProps) {
  const [name, setName] = React.useState(initialMember?.name ?? "");
  const [relationship, setRelationship] = React.useState(initialMember?.relationship ?? "");
  const [dateOfBirth, setDateOfBirth] = React.useState(initialMember?.dateOfBirth ?? "");
  const [gender, setGender] = React.useState<"" | "male" | "female" | "other">(initialMember?.gender ?? "");
  const [genderTouched, setGenderTouched] = React.useState(Boolean(initialMember?.gender));
  const [weightText, setWeightText] = React.useState(initialMember?.weightKg ? String(initialMember.weightKg) : "");
  const [allergiesText, setAllergiesText] = React.useState(initialMember?.allergies.join(", ") ?? "");
  const [conditionsText, setConditionsText] = React.useState(initialMember?.chronicConditions.join(", ") ?? "");
  const [notes, setNotes] = React.useState(initialMember?.notes ?? "");
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const previewAge = computeAgeFromDob(dateOfBirth, todayIso) ?? initialMember?.age;

  const syncInferredGender = (nextRel: string, nextName: string) => {
    const inferred = inferGenderFromRelationship(nextRel, nextName);
    if (inferred && (!gender || !genderTouched)) setGender(inferred);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    const weightNum = Number(weightText);
    try {
      await onSave({
        name: name.trim(),
        relationship: relationship.trim(),
        dateOfBirth,
        gender,
        weightKg: Number.isFinite(weightNum) && weightNum > 0 ? weightNum : undefined,
        allergies: parseList(allergiesText),
        chronicConditions: parseList(conditionsText),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể lưu hồ sơ.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ApothecaryDialog
      open={open}
      onClose={onClose}
      title={initialMember ? "Chỉnh sửa hồ sơ thành viên" : "Thêm thành viên gia đình"}
      description="Lưu thông tin dị ứng thuốc và bệnh nền để kiểm tra an toàn mỗi lần uống."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errorMsg ? (
          <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2 text-[14px] font-medium text-[#8A1515]">
            {errorMsg}
          </div>
        ) : null}

        <div className="flex items-center gap-3 rounded-xl bg-[#F7F5F0] p-3">
          <FamilyPortrait memberId={initialMember?.id} name={name} relationship={relationship} age={previewAge} gender={gender || undefined} size="md" />
          <div>
            <p className="text-[12px] font-semibold text-[#425449]">Xem trước chân dung</p>
            <p className="font-serif text-[16px] font-semibold text-[#14281D]">{name.trim() || "Thành viên mới"}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Họ và tên *</label>
            <ApothecaryInput required value={name} onChange={(e) => { setName(e.target.value); syncInferredGender(relationship, e.target.value); }} placeholder="Ví dụ: Nguyễn Thị Mai" />
          </div>
          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Vai trò trong nhà</label>
            <ApothecaryInput value={relationship} onChange={(e) => { setRelationship(e.target.value); syncInferredGender(e.target.value, name); }} placeholder="Ông, Bà, Bố, Mẹ, Bé..." />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Ngày sinh</label>
            <ApothecaryInput type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Giới tính</label>
            <select
              value={gender}
              onChange={(e) => { setGender(e.target.value as "" | "male" | "female" | "other"); setGenderTouched(true); }}
              className="flex min-h-[42px] w-full rounded-xl border border-[#E3DDD2] bg-[#EFECE4]/70 px-3 py-2 text-[14px] text-[#14281D]"
            >
              <option value="">Chưa chọn</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
              <option value="other">Khác</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Cân nặng (kg)</label>
            <ApothecaryInput type="number" min={1} step="0.5" value={weightText} onChange={(e) => setWeightText(e.target.value)} placeholder="60" />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Thuốc / thành phần dị ứng (cách nhau dấu phẩy)</label>
          <ApothecaryInput value={allergiesText} onChange={(e) => setAllergiesText(e.target.value)} placeholder="Ví dụ: Penicillin, Aspirin" />
        </div>

        <div>
          <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Bệnh nền đang theo dõi (cách nhau dấu phẩy)</label>
          <ApothecaryInput value={conditionsText} onChange={(e) => setConditionsText(e.target.value)} placeholder="Ví dụ: Tăng huyết áp, Tiểu đường tuýp 2" />
        </div>

        <div>
          <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Ghi chú chăm sóc</label>
          <ApothecaryTextarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ví dụ: Hay quên cữ tối, tránh thuốc gây xót dạ dày..." />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="min-h-[42px] rounded-xl px-4 text-[14px] font-semibold">
            Hủy
          </Button>
          <Button type="submit" disabled={saving} className="min-h-[42px] rounded-xl bg-[#1B4332] px-5 text-[14px] font-bold text-[#FFFDF9] hover:bg-[#14281D]">
            {saving ? "Đang lưu..." : initialMember ? "Lưu thay đổi" : "Thêm thành viên"}
          </Button>
        </div>
      </form>
    </ApothecaryDialog>
  );
}
