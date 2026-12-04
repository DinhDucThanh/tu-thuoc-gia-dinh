import { MEDICAL_DISCLAIMER, SAMPLE_DRUG_DOCUMENTS } from "@/lib/mock-data/knowledge-data";
import { formatClockHHMM, getLocalDateIso } from "@/lib/supabase/care-mappers";
import type { ChatMessage, FamilyMember, Medicine } from "@/types/medical";

export function deriveSessionTitle(rawText: string): string {
  const clean = rawText.trim().replace(/\s+/g, " ");
  return clean.length <= 46 ? clean : `${clean.slice(0, 45).trimEnd()}...`;
}

export function formatSessionTimeLabel(isoTimestamp: string, todayIso: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "Vừa xong";
  const dateIso = getLocalDateIso(date);
  const clock = formatClockHHMM(date);
  if (dateIso === todayIso) return `Hôm nay · ${clock}`;
  const [, month, day] = dateIso.split("-");
  return `${day}/${month} · ${clock}`;
}

/** Tạo 4 câu hỏi gợi ý động dựa trên thành viên và thuốc thật trong tủ. */
export function buildDynamicSuggestedQuestions(
  member: FamilyMember | null,
  medicines: Medicine[],
): string[] {
  const med1 = medicines[0];
  const med2 = medicines[1];

  if (member && med1) {
    const items: string[] = [
      `${member.shortName} dùng ${med1.name} cần lưu ý gì theo hồ sơ sức khỏe?`,
    ];
    if (med2) {
      items.push(`${med1.name} và ${med2.name} có dùng chung cho ${member.shortName} được không?`);
    }
    if (member.allergies.length > 0) {
      items.push(`Với tiền sử dị ứng ${member.allergies[0]}, ${member.shortName} cần tránh loại thuốc nào?`);
    } else if (member.chronicConditions.length > 0) {
      items.push(`Người có ${member.chronicConditions[0]} như ${member.shortName} cần kiêng thuốc gì?`);
    } else {
      items.push(`Nếu ${member.shortName} lỡ quên một cữ ${med1.name} thì xử trí thế nào?`);
    }
    if (items.length < 4) {
      items.push(`${med1.name} nên uống trước hay sau bữa ăn cho ${member.shortName}?`);
    }
    return items.slice(0, 4);
  }

  if (member) {
    const items: string[] = [
      `Với hồ sơ của ${member.shortName}, nên chuẩn bị những thuốc cơ bản nào trong tủ?`,
    ];
    if (member.allergies.length > 0) {
      items.push(`Khi ${member.shortName} dị ứng ${member.allergies[0]}, cần tránh những nhóm thuốc nào?`);
    } else if (member.chronicConditions.length > 0) {
      items.push(`Người đang theo dõi ${member.chronicConditions[0]} như ${member.shortName} nên thận trọng thuốc gì?`);
    } else {
      items.push(`Cách dùng thuốc hạ sốt, giảm đau an toàn cho ${member.shortName}?`);
    }
    items.push("Cách bảo quản thuốc tại nhà đúng cách để giữ nguyên tác dụng?");
    items.push("Khi nào cần hỏi bác sĩ trước khi uống thuốc giảm đau?");
    return items.slice(0, 4);
  }

  if (med1) {
    const items: string[] = [
      `Thuốc ${med1.name} trong tủ nhà mình có công dụng và cách dùng thế nào?`,
    ];
    if (med2) items.push(`${med1.name} có tương tác cần tránh với ${med2.name} không?`);
    items.push(`Cách kiểm tra hạn dùng và bảo quản ${med1.name} đúng cách?`);
    items.push("Khi nào cần hỏi bác sĩ trước khi uống thuốc giảm đau?");
    return items.slice(0, 4);
  }

  return [
    "Cách bảo quản thuốc tại nhà đúng cách để giữ nguyên tác dụng?",
    "Khi nào cần hỏi bác sĩ trước khi uống thuốc giảm đau?",
    "Nếu lỡ quên một cữ thuốc hằng ngày thì xử trí thế nào?",
    "Những loại thuốc thiết yếu nào nên có sẵn trong tủ thuốc gia đình?",
  ];
}

function buildGeneralReplyContent(qLower: string): string | null {
  if (qLower.includes("bảo quản")) {
    return "Thuốc gia đình nên giữ nguyên trong vỉ hoặc hộp gốc có nhãn và hạn sử dụng, đặt nơi khô ráo, thoáng mát (tránh nắng gắt, tránh nhà tắm ẩm ướt hoặc gần bếp). Các thuốc siro đã mở nắp hoặc thuốc cần trữ mát cần ghi rõ ngày mở nắp và kiểm tra định kỳ mỗi 3 tháng.";
  }
  if (qLower.includes("giảm đau") && qLower.includes("bác sĩ")) {
    return "Gia đình nên hỏi bác sĩ trước khi uống thuốc giảm đau nếu người dùng có tiền sử dị ứng thuốc, đau hoặc loét dạ dày, bệnh gan/thận, tăng huyết áp, đang mang thai/cho con bú, đang uống thuốc kê đơn hằng ngày, hoặc cơn đau kéo dài quá 3 ngày không giảm.";
  }
  if (qLower.includes("quên") && (qLower.includes("cữ") || qLower.includes("liều"))) {
    return "Nếu mới quên trong thời gian ngắn, hãy uống bù ngay khi nhớ ra. Nếu đã gần sát giờ uống cữ tiếp theo, hãy bỏ qua cữ đã quên và uống tiếp như lịch bình thường — tuyệt đối không tự ý uống gấp đôi liều.";
  }
  if (qLower.includes("thiết yếu") || qLower.includes("chuẩn bị")) {
    return "Tủ thuốc gia đình cơ bản nên có: thuốc hạ sốt giảm đau đơn chất phù hợp từng độ tuổi, gói bù nước điện giải (Oresol), nước muối sinh lý 0,9%, dung dịch sát khuẩn nhẹ, băng gạc y tế và nhiệt kế. Luôn tách riêng thuốc người lớn và trẻ em.";
  }
  return null;
}

function evaluateSafetyAlert(
  qLower: string,
  member: FamilyMember | null,
): ChatMessage["safetyAlert"] {
  if (!member) return undefined;
  const matchedAllergy = member.allergies.find((item) => qLower.includes(item.toLowerCase()));
  const crossPenicillin =
    (qLower.includes("augmentin") || qLower.includes("amoxicillin")) &&
    member.allergies.some((a) => a.toLowerCase().includes("penicillin"));
  if (matchedAllergy || crossPenicillin) {
    const allergen = matchedAllergy ?? "Penicillin";
    return {
      level: "danger",
      title: `Cảnh báo dị ứng: ${member.shortName} từng dị ứng ${allergen}`,
      detail: `Hồ sơ của ${member.name} ghi nhận dị ứng ${allergen}. Tuyệt đối không tự ý dùng thuốc chứa thành phần này vì có thể gây phản ứng nguy hiểm.`,
    };
  }
  const mentionsNsaid =
    qLower.includes("ibuprofen") || qLower.includes("aspirin") || qLower.includes("giảm đau");
  const hasStomachOrBp = member.chronicConditions.some(
    (c) => c.toLowerCase().includes("dạ dày") || c.toLowerCase().includes("huyết áp"),
  );
  if (mentionsNsaid && hasStomachOrBp && !qLower.includes("khi nào cần hỏi bác sĩ")) {
    return {
      level: "danger",
      title: `Lưu ý thận trọng với bệnh nền của ${member.shortName}`,
      detail: `${member.name} đang theo dõi ${member.chronicConditions.join(", ")}. Không tự ý dùng thuốc giảm đau chống viêm nhóm NSAID (như Ibuprofen, Aspirin) khi chưa hỏi ý kiến bác sĩ.`,
    };
  }
  if (member.allergies.length > 0 || member.chronicConditions.length > 0) {
    return {
      level: "warning",
      title: `Thông tin an toàn đang đối chiếu cho ${member.shortName}`,
      detail: `Dị ứng cần tránh: ${member.allergies.length ? member.allergies.join(", ") : "Chưa ghi nhận"}. Bệnh nền đang theo dõi: ${member.chronicConditions.length ? member.chronicConditions.join(", ") : "Không có"}.`,
    };
  }
  return undefined;
}

/** Tạo phản hồi Dược sĩ bám sát hồ sơ thành viên và tủ thuốc thực tế của người dùng. */
export function buildPersonalizedPharmacistReply(
  query: string,
  member: FamilyMember | null,
  medicines: Medicine[],
  timeLabel: string,
  nextId: number,
): ChatMessage {
  const qLower = query.toLowerCase();
  const targetName = member ? member.name : "gia đình";
  const matchedCabinetMeds = medicines.filter(
    (m) =>
      qLower.includes(m.name.toLowerCase()) ||
      (Boolean(m.genericName) && qLower.includes(m.genericName.toLowerCase())),
  );
  const matchedDocs = SAMPLE_DRUG_DOCUMENTS.filter((doc) =>
    doc.keywords.some((kw) => qLower.includes(kw)),
  ).slice(0, 2);

  let content = buildGeneralReplyContent(qLower);
  if (!content && matchedCabinetMeds.length > 0) {
    const med = matchedCabinetMeds[0];
    const details = [
      med.mainPurpose ? `Công dụng chính: ${med.mainPurpose}.` : "",
      med.usageInstructions ? `Hướng dẫn lưu trong tủ: ${med.usageInstructions}.` : "",
      `Tồn kho hiện còn ${med.quantity} ${med.unit}${med.expiryDate ? `, hạn dùng ${med.expiryDate}` : ""}.`,
    ].filter(Boolean).join(" ");
    content = `Đã đối chiếu ${med.name} trong tủ thuốc gia đình${member ? ` theo hồ sơ của ${targetName}` : ""}. ${details}`;
  } else if (!content && matchedDocs.length > 0) {
    const ageNote =
      member && member.age > 0
        ? ` (${member.age} tuổi${member.weightKg ? `, nặng ${member.weightKg} kg` : ""})`
        : "";
    content = `Đối chiếu theo hồ sơ của ${targetName}${ageNote}: ${matchedDocs[0].summary}`;
  } else if (!content) {
    content = member
      ? `Đã tiếp nhận câu hỏi cho ${targetName}. Bạn có thể nêu rõ tên thuốc đang cầm trên tay hoặc triệu chứng cụ thể để Dược sĩ đối chiếu với dị ứng, bệnh nền và tủ thuốc của gia đình.`
      : "Đã tiếp nhận câu hỏi cho gia đình. Bạn có thể thêm tên thuốc cụ thể trong tủ hoặc tạo hồ sơ thành viên ở cột bên phải để Dược sĩ tư vấn sát hơn.";
  }

  const citations = [
    ...matchedCabinetMeds.slice(0, 2).map((med, idx) => ({
      id: `cab-${nextId}-${idx}`,
      title: `${med.name}${med.strength ? ` (${med.strength})` : ""}`,
      source: "Tủ thuốc gia đình của bạn",
      hybridScore: 1,
      excerpt: med.usageInstructions || med.mainPurpose || `Vị trí: ${med.storageLocation}, còn ${med.quantity} ${med.unit}.`,
    })),
    ...matchedDocs.map((doc, idx) => ({
      id: `doc-${nextId}-${idx}`,
      title: doc.title.split("—")[0].trim(),
      source: doc.source.includes("DDI") ? "Cẩm nang An toàn dùng thuốc" : doc.source,
      hybridScore: Number((doc.baseVectorScore - idx * 0.03).toFixed(2)),
      excerpt: doc.summary,
    })),
  ].slice(0, 3);

  return {
    id: `msg-ai-${nextId}`,
    role: "assistant",
    timestampLabel: timeLabel,
    memberName: member?.name,
    safetyAlert: evaluateSafetyAlert(qLower, member),
    content,
    citations: citations.length > 0 ? citations : undefined,
    disclaimer: MEDICAL_DISCLAIMER,
  };
}
