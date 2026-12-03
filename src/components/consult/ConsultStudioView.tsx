"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import type { FamilyMember } from "@/types/medical";
import { ConsultThread } from "./ConsultThread";
import { MemberFormModal } from "./MemberFormModal";

const FALLBACK_MEMBER: FamilyMember = {
  id: "fallback-family",
  name: "Gia đình",
  shortName: "Gia đình",
  relationship: "Chung",
  age: 35,
  allergies: [],
  chronicConditions: [],
  habitLabel: "Hồ sơ chung",
  cluster: {
    code: "stable",
    label: "Hồ sơ chung",
    adherenceRate: 90,
    summary: "Chưa có thành viên riêng.",
  },
  notes: "",
};

/** Màn hình Hỏi Dược sĩ & Quản lý hồ sơ sức khỏe gia đình (/family). */
export function ConsultStudioView() {
  const searchParams = useSearchParams();
  const paramMember = searchParams.get("member");
  const paramQuery = searchParams.get("q") ?? "";
  const {
    members,
    selectedMember,
    hasSelectedManually,
    setSelectedMemberId,
    saveFamilyMember,
  } = useFamilyCare();

  const [memberModalOpen, setMemberModalOpen] = React.useState(false);
  const [editingMember, setEditingMember] =
    React.useState<FamilyMember | null>(null);

  const urlMember = members.find((m) => m.id === paramMember);
  const effectiveMember =
    (!hasSelectedManually && urlMember ? urlMember : selectedMember) ??
    FALLBACK_MEMBER;

  return (
    <>
      <ConsultThread
        key={paramQuery}
        member={effectiveMember}
        allMembers={members}
        initialQuery={paramQuery}
        onSelectMember={setSelectedMemberId}
        onOpenAddMember={() => {
          setEditingMember(null);
          setMemberModalOpen(true);
        }}
        onOpenEditMember={(m) => {
          setEditingMember(m);
          setMemberModalOpen(true);
        }}
      />

      <MemberFormModal
        key={editingMember?.id ?? (memberModalOpen ? "new-member" : "closed")}
        open={memberModalOpen}
        onClose={() => {
          setMemberModalOpen(false);
          setEditingMember(null);
        }}
        initialMember={editingMember}
        onSave={async (draft) => {
          await saveFamilyMember(draft, editingMember?.id);
          setEditingMember(null);
        }}
      />
    </>
  );
}
