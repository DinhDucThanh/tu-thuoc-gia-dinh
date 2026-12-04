"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useFamilyCare } from "@/components/shell/FamilyCareContext";
import type { FamilyMember } from "@/types/medical";
import { ConsultThread } from "./ConsultThread";
import { MemberFormModal } from "./MemberFormModal";

/** Màn hình Hỏi Dược sĩ & Quản lý hồ sơ sức khỏe gia đình (/family). */
export function ConsultStudioView() {
  const searchParams = useSearchParams();
  const paramMember = searchParams.get("member");
  const paramQuery = searchParams.get("q") ?? "";
  const {
    userId,
    userDisplayName,
    todayIso,
    members,
    medicines,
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
    !hasSelectedManually && urlMember ? urlMember : selectedMember;

  return (
    <>
      <ConsultThread
        userId={userId}
        accountName={userDisplayName}
        todayIso={todayIso}
        member={effectiveMember}
        allMembers={members}
        medicines={medicines}
        initialQuery={paramQuery}
        hasUrlMember={Boolean(urlMember)}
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
        todayIso={todayIso}
        onSave={async (draft) => {
          await saveFamilyMember(draft, editingMember?.id);
          setEditingMember(null);
        }}
      />
    </>
  );
}
