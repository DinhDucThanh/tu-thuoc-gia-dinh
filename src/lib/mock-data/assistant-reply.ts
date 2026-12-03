import type { ChatMessage, FamilyMember } from "@/types/medical";
import { MEDICAL_DISCLAIMER, SAMPLE_DRUG_DOCUMENTS } from "./knowledge-data";

/** Tạo câu trả lời dễ hiểu cho bệnh nhân dựa trên dị ứng, bệnh nền và sách thuốc. */
export function buildSimulatedAssistantReply(
  query: string,
  member: FamilyMember,
  nextId: number,
  timeLabel: string,
): ChatMessage {
  const qLower = query.toLowerCase();
  const matchedAllergy = member.allergies.find((item) =>
    qLower.includes(item.toLowerCase()),
  );
  const mentionsAugmentinWithPenicillin =
    qLower.includes("augmentin") &&
    member.allergies.some((a) => a.toLowerCase().includes("penicillin"));
  const mentionsPainkillerConflict =
    qLower.includes("ibuprofen") || qLower.includes("aspirin");
  const hasStomachOrBp = member.chronicConditions.some(
    (c) => c.includes("dạ dày") || c.includes("huyết áp"),
  );

  let safetyAlert: ChatMessage["safetyAlert"];
  if (matchedAllergy || mentionsAugmentinWithPenicillin) {
    const allergen = matchedAllergy ?? "Penicillin (có trong Augmentin)";
    safetyAlert = {
      level: "danger",
      title: `CẢNH BÁO ĐỎ: ${member.shortName} bị dị ứng ${allergen}`,
      detail: `Hồ sơ của ${member.name} ghi nhận tiền sử dị ứng ${allergen}. Tuyệt đối không dùng thuốc này vì có thể gây phản ứng nguy hiểm.`,
    };
  } else if (mentionsPainkillerConflict && hasStomachOrBp) {
    safetyAlert = {
      level: "danger",
      title: `CẢNH BÁO ĐỎ: Thuốc xung đột với bệnh nền của ${member.shortName}`,
      detail: `${member.name} đang theo dõi ${member.chronicConditions.join(", ")}. Không nên tự ý uống Ibuprofen hoặc Aspirin vì dễ gây xót dạ dày và làm huyết áp khó ổn định.`,
    };
  } else if (member.allergies.length > 0 || member.chronicConditions.length > 0) {
    safetyAlert = {
      level: "warning",
      title: `Lưu ý sức khỏe của ${member.shortName}`,
      detail: `Dị ứng cần tránh: ${member.allergies.length ? member.allergies.join(", ") : "Không có"}. Bệnh đang theo dõi: ${member.chronicConditions.join(", ")}.`,
    };
  }

  const matchedDocs = SAMPLE_DRUG_DOCUMENTS.filter((doc) =>
    doc.keywords.some((kw) => qLower.includes(kw)),
  );
  const citationsSource =
    matchedDocs.length > 0 ? matchedDocs.slice(0, 2) : SAMPLE_DRUG_DOCUMENTS.slice(0, 2);

  const content =
    matchedDocs.length > 0
      ? `Đối chiếu với hồ sơ của ${member.name} (${member.age} tuổi${member.weightKg ? `, nặng ${member.weightKg} kg` : ""}): ${citationsSource[0].summary}`
      : `Đã kiểm tra câu hỏi theo hồ sơ sức khỏe của ${member.name}. Gia đình hãy nhập rõ tên loại thuốc đang cầm trên tay để Dược sĩ AI đối chiếu dị ứng và nhắc cách uống phù hợp nhất.`;

  return {
    id: `msg-ai-${nextId}`,
    role: "assistant",
    timestampLabel: timeLabel,
    memberName: member.name,
    safetyAlert,
    content,
    citations: citationsSource.map((doc, idx) => ({
      id: `cit-${nextId}-${idx}`,
      title: doc.title.split("—")[0].trim(),
      source: doc.source.includes("DDI")
        ? "Cẩm nang An toàn dùng thuốc"
        : doc.source,
      hybridScore: Number((doc.baseVectorScore - idx * 0.03).toFixed(2)),
      excerpt: doc.summary,
    })),
    disclaimer: MEDICAL_DISCLAIMER,
  };
}
