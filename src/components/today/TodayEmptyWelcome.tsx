"use client";

import { UserPlus } from "lucide-react";
import { MemberFormModal } from "@/components/consult/MemberFormModal";
import { Button } from "@/components/ui/button";
import type { FamilyMemberDraft } from "@/types/medical";

interface TodayEmptyWelcomeProps {
  error: string | null;
  todayIso: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSaveMember: (draft: FamilyMemberDraft) => Promise<void>;
}

/** Màn hình chào mừng khi gia đình chưa có hồ sơ thành viên nào. */
export function TodayEmptyWelcome({
  error,
  todayIso,
  open,
  onOpen,
  onClose,
  onSaveMember,
}: TodayEmptyWelcomeProps) {
  return (
    <div className="surface-ticket space-y-4 rounded-[24px] p-6 sm:p-8">
      {error ? (
        <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-4 py-3 text-[14px] text-[#8A1515]">
          {error}
        </div>
      ) : null}
      <h1 className="font-serif text-[26px] font-semibold text-[#14281D]">
        Chào mừng gia đình đến với Tủ Thuốc Gia Đình
      </h1>
      <p className="max-w-2xl text-[15px] leading-relaxed text-[#425449]">
        Hãy tạo hồ sơ thành viên đầu tiên (Ông, Bà, Bố, Mẹ hoặc Bé) kèm dị ứng và bệnh nền để bắt đầu lên lịch nhắc uống thuốc mỗi ngày.
      </p>
      <Button
        type="button"
        onClick={onOpen}
        className="min-h-[46px] rounded-xl bg-[#1B4332] px-5 text-[15px] font-bold text-[#FFFDF9] hover:bg-[#14281D]"
      >
        <UserPlus className="h-4 w-4" />
        Thêm thành viên đầu tiên
      </Button>

      <MemberFormModal
        open={open}
        onClose={onClose}
        todayIso={todayIso}
        onSave={onSaveMember}
      />
    </div>
  );
}
