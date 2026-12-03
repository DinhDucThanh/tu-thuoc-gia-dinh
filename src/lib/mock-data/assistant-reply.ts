import type { ChatMessage, FamilyMember } from "@/types/medical";
import { MEDICAL_DISCLAIMER, SAMPLE_DRUG_DOCUMENTS } from "./knowledge-data";

/** Tạo phản hồi mô phỏng kết hợp hồ sơ thành viên, cảnh báo ML và trích dẫn RAG. */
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
  const mentionsNsaid =
    qLower.includes("ibuprofen") || qLower.includes("aspirin");
  const hasUlcerOrBp = member.chronicConditions.some(
    (c) => c.includes("dạ dày") || c.includes("huyết áp"),
  );

  let safetyAlert: ChatMessage["safetyAlert"];
  if (matchedAllergy || mentionsAugmentinWithPenicillin) {
    const allergen = matchedAllergy ?? "Penicillin (có trong Augmentin)";
    safetyAlert = {
      level: "danger",
      title: `CẢNH BÁO AN TOÀN ĐỎ: Nguy cơ dị ứng ${allergen}`,
      detail: `Hồ sơ của ${member.name} ghi nhận tiền sử dị ứng ${allergen}. Tuyệt đối không tự ý sử dụng thuốc có hoạt chất liên quan.`,
    };
  } else if (mentionsNsaid && hasUlcerOrBp) {
    safetyAlert = {
      level: "danger",
      title: "CẢNH BÁO DDI & BỆNH NỀN (ML #4)",
      detail: `${member.name} có bệnh nền ${member.chronicConditions.join(", ")}. Nhóm NSAIDs (Ibuprofen/Aspirin) có nguy cơ gây xuất huyết tiêu hóa và làm giảm hiệu lực thuốc hạ áp.`,
    };
  } else if (member.allergies.length > 0 || member.chronicConditions.length > 0) {
    safetyAlert = {
      level: "warning",
      title: `Lưu ý hồ sơ lâm sàng · ${member.name}`,
      detail: `Dị ứng cần tránh: ${member.allergies.length ? member.allergies.join(", ") : "Chưa ghi nhận"}. Bệnh nền theo dõi: ${member.chronicConditions.join(", ")}.`,
    };
  }

  const matchedDocs = SAMPLE_DRUG_DOCUMENTS.filter((doc) =>
    doc.keywords.some((kw) => qLower.includes(kw)),
  );
  const citationsSource =
    matchedDocs.length > 0 ? matchedDocs.slice(0, 2) : SAMPLE_DRUG_DOCUMENTS.slice(0, 2);

  const content =
    matchedDocs.length > 0
      ? `Đối chiếu với hồ sơ của ${member.name} (${member.age} tuổi${member.weightKg ? `, ${member.weightKg} kg` : ""}): ${citationsSource[0].summary} Hệ thống đã kiểm tra chéo danh sách dị ứng và tương tác thuốc trong tủ trước khi hiển thị hướng dẫn.`
      : `Đã đối chiếu câu hỏi với hồ sơ ${member.name} (Nhóm hành vi ML #3: ${member.cluster.label}). Theo tài liệu trong drug_documents, vui lòng cung cấp tên thuốc cụ thể trong tủ hoặc liều đang dùng để AI rà soát tương tác DDI chi tiết hơn.`;

  return {
    id: `msg-ai-${nextId}`,
    role: "assistant",
    timestampLabel: timeLabel,
    memberName: member.name,
    safetyAlert,
    mlInsights: [
      `ML #3 Hành vi: ${member.cluster.label} (${member.cluster.adherenceRate}%)`,
      `RAG Hybrid: ${citationsSource.length} tài liệu trích xuất`,
    ],
    content,
    citations: citationsSource.map((doc, idx) => ({
      id: `cit-${nextId}-${idx}`,
      title: doc.title,
      source: `${doc.source} · drug_documents`,
      hybridScore: Number((doc.baseVectorScore - idx * 0.03).toFixed(2)),
      excerpt: doc.summary,
    })),
    disclaimer: MEDICAL_DISCLAIMER,
  };
}
