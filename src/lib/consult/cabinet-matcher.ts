import type { HybridRagHit } from "@/lib/rag/hybrid-retrieval";
import type { FamilyMember, Medicine } from "@/types/medical";

export interface CabinetMedAssessment {
  medicine: Medicine;
  reason: string;
}

export interface CabinetAnalysisResult {
  matched: CabinetMedAssessment[];
  asNeeded: CabinetMedAssessment[];
  avoid: CabinetMedAssessment[];
  unrelated: CabinetMedAssessment[];
  expandedRagQuery: string;
}

interface ConditionRule {
  conditionPattern: RegExp;
  drugPattern: RegExp;
  note: string;
}

const CONDITION_RULES: ConditionRule[] = [
  { conditionPattern: /(huyết áp|tim mạch)/u, drugPattern: /(amlodipine|amlor|perindopril|coversyl|losartan|bisoprolol|concor|kiểm soát huyết áp|tăng huyết áp)/u, note: "Phù hợp kiểm soát huyết áp." },
  { conditionPattern: /(dạ dày|loét|trào ngược|tiêu hóa)/u, drugPattern: /(omeprazole|esomeprazole|nexium|pantoprazole|gaviscon|phosphalugel|yumangel|bảo vệ niêm mạc dạ dày|giảm trào ngược|đau dạ dày)/u, note: "Phù hợp bảo vệ niêm mạc và giảm triệu chứng dạ dày." },
  { conditionPattern: /(tiểu đường|đái tháo đường|đường huyết)/u, drugPattern: /(metformin|glucophage|gliclazide|diamicron|tiểu đường|đường huyết)/u, note: "Phù hợp kiểm soát đường huyết." },
  { conditionPattern: /(mỡ máu|cholesterol|lipid)/u, drugPattern: /(atorvastatin|rosuvastatin|lipitor|crestor|mỡ máu)/u, note: "Phù hợp kiểm soát mỡ máu." },
  { conditionPattern: /(béo phì|thừa cân|giảm cân)/u, drugPattern: /(béo phì|giảm cân)/u, note: "Phù hợp theo mục tiêu kiểm soát cân nặng nếu đã được bác sĩ kê đơn." },
  { conditionPattern: /(tiêu chảy|đi ngoài)/u, drugPattern: /(oresol|smecta|berberin|enterogermina|loperamide|tiêu chảy|men vi sinh)/u, note: "Phù hợp hỗ trợ cầm tiêu chảy và bù điện giải." },
  { conditionPattern: /(ho|đờm|viêm họng|đau họng)/u, drugPattern: /(acetylcysteine|acemuc|ambroxol|mucosolvan|eugica|bảo thanh|trị ho|long đờm)/u, note: "Phù hợp hỗ trợ giảm ho, tiêu đờm." },
  { conditionPattern: /(dị ứng|sổ mũi|mề đay)/u, drugPattern: /(loratadine|cetirizine|fexofenadine|telfast|kháng histamin|sổ mũi)/u, note: "Phù hợp giảm triệu chứng dị ứng." },
  { conditionPattern: /(sốt|đau đầu|nhức đầu|hạ sốt)/u, drugPattern: /(paracetamol|hapacol|panadol|hạ sốt)/u, note: "Phù hợp hạ sốt, giảm đau nhẹ (ít kích ứng dạ dày hơn NSAID)." },
];

export function isCabinetOrMemberConditionQuery(
  qLower: string,
  hasExplicitDrugInQuery: boolean,
  member: FamilyMember | null | undefined,
): boolean {
  if (hasExplicitDrugInQuery) return false;
  if (/(trong tủ|tủ thuốc|đang có|hiện có|có sẵn|thuốc nào trong nhà|loại thuốc nào|uống thuốc nào|uống loại nào|bệnh của|bệnh nền|tình trạng của|hợp với)/u.test(qLower)) {
    return true;
  }
  if (!member) return false;
  const nameTokens = `${member.name} ${member.shortName ?? ""}`
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  return /uống|dùng/u.test(qLower) && nameTokens.some((tok) => qLower.includes(tok));
}

function getAllergyOrDiseaseConflict(medHaystack: string, member: FamilyMember | null): string | null {
  if (!member) return null;
  const label = member.shortName || member.name;
  for (const allergy of member.allergies ?? []) {
    const token = allergy.toLowerCase();
    if (medHaystack.includes(token)) return `Trùng dị ứng '${allergy}' trong hồ sơ ${label}.`;
    if (token.includes("penicillin") && /(amoxicillin|augmentin|klamentin|ampicillin|cefixime|cefuroxime|cephalexin)/.test(medHaystack)) {
      return `Có nguy cơ dị ứng chéo với '${allergy}' của ${label}.`;
    }
  }
  const chronic = (member.chronicConditions ?? []).join(" ").toLowerCase();
  if (/(dạ dày|loét|trào ngược)/.test(chronic) && /(ibuprofen|aspirin|diclofenac|meloxicam|celecoxib|alaxan)/.test(medHaystack)) {
    return `Chứa nhóm NSAID có thể gây kích ứng hoặc xuất huyết dạ dày của ${label}.`;
  }
  if (/huyết áp/.test(chronic) && /(decolgen|tiffy|cam thảo|bảo thanh|ibuprofen|alaxan|diclofenac)/.test(medHaystack)) {
    return `Có thể làm tăng hoặc mất ổn định huyết áp của ${label}.`;
  }
  return null;
}

export function analyzeCabinetForMember(
  question: string,
  member: FamilyMember | null | undefined,
  medicines: Medicine[],
): CabinetAnalysisResult {
  const matched: CabinetMedAssessment[] = [];
  const asNeeded: CabinetMedAssessment[] = [];
  const avoid: CabinetMedAssessment[] = [];
  const unrelated: CabinetMedAssessment[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const memberConditionsText = `${(member?.chronicConditions ?? []).join(" ")} ${question}`.toLowerCase();
  const label = member?.name ?? "thành viên này";

  for (const med of medicines) {
    const haystack = `${med.name} ${med.genericName} ${med.mainPurpose} ${med.category}`.toLowerCase();
    if (med.quantity <= 0) {
      avoid.push({ medicine: med, reason: "Thuốc đã hết tồn kho trong tủ." });
      continue;
    }
    if (med.expiryDate && med.expiryDate < todayIso) {
      avoid.push({ medicine: med, reason: `Đã hết hạn sử dụng (${med.expiryDate}), tuyệt đối không dùng.` });
      continue;
    }
    const conflict = getAllergyOrDiseaseConflict(haystack, member ?? null);
    if (conflict) {
      avoid.push({ medicine: med, reason: conflict });
      continue;
    }

    const hitRule = CONDITION_RULES.find(
      (rule) => rule.conditionPattern.test(memberConditionsText) && rule.drugPattern.test(haystack),
    );
    if (hitRule) {
      const instr = med.usageInstructions ? ` Cách dùng đã lưu: ${med.usageInstructions}` : "";
      matched.push({ medicine: med, reason: `${hitRule.note}${instr}` });
      continue;
    }

    if (/(paracetamol|hapacol|panadol|oresol)/.test(haystack)) {
      const instr = med.usageInstructions ? ` ${med.usageInstructions}` : "";
      asNeeded.push({
        medicine: med,
        reason: `Chỉ dùng dự phòng khi có triệu chứng sốt hoặc đau nhẹ (an toàn cho dạ dày hơn nhóm NSAID).${instr}`,
      });
      continue;
    }

    unrelated.push({
      medicine: med,
      reason: `Thuốc dùng cho mục đích khác (${med.category || med.mainPurpose}), không thuộc bệnh nền của ${label}; không tự ý dùng.`,
    });
  }

  const queryMeds = [...matched, ...asNeeded].map((x) => `${x.medicine.name} ${x.medicine.genericName}`.trim());
  const fallbackMeds = medicines.map((m) => m.name);
  const expandedRagQuery = Array.from(
    new Set([...(queryMeds.length > 0 ? queryMeds : fallbackMeds), ...(member?.chronicConditions ?? [])]),
  )
    .join(" ")
    .trim();

  return { matched, asNeeded, avoid, unrelated, expandedRagQuery: expandedRagQuery || question };
}

const COMBO_BRAND_EXCLUSIONS = ["alaxan", "panadol extra", "tiffy", "decolgen"];

export function hitMatchesMedicine(hit: HybridRagHit, med: Medicine): boolean {
  const slug = String(hit.metadata?.slug ?? hit.id.split("::")[0]).toLowerCase();
  const titleLower = hit.title.toLowerCase();
  const medLower = `${med.name} ${med.genericName}`.toLowerCase();
  const tokens = medLower
    .split(/[\s+/(),]+/)
    .filter((t) => t.length >= 4 && !/^(viên|giảm|chống|bệnh|thuốc|20mg|500mg|5mg|81mg)$/.test(t));

  for (const combo of COMBO_BRAND_EXCLUSIONS) {
    if (!medLower.includes(combo) && (titleLower.includes(combo) || slug.includes(combo.replace(/\s+/g, "-")))) {
      return false;
    }
  }
  return tokens.some((tok) => titleLower.includes(tok) || slug.includes(tok));
}

export function prioritizeCabinetHits(hits: HybridRagHit[], medicines: Medicine[]): HybridRagHit[] {
  if (medicines.length === 0) return hits;
  const matched = hits.filter((h) => medicines.some((m) => hitMatchesMedicine(h, m)));
  const source = matched.length > 0 ? matched : hits;
  const firstPerDrug: HybridRagHit[] = [];
  const remainder: HybridRagHit[] = [];
  const seenSlugs = new Set<string>();
  for (const h of source) {
    const slug = String(h.metadata?.slug ?? h.id.split("::")[0]);
    if (!seenSlugs.has(slug)) {
      seenSlugs.add(slug);
      firstPerDrug.push(h);
    } else {
      remainder.push(h);
    }
  }
  return [...firstPerDrug, ...remainder];
}

export function formatCabinetClinicalSummary(
  member: FamilyMember | null | undefined,
  analysis: CabinetAnalysisResult,
): string {
  const lines: string[] = [];
  const condStr = member?.chronicConditions?.length ? ` · Bệnh nền: **${member.chronicConditions.join(", ")}**` : "";
  const allergyStr = member?.allergies?.length ? ` · Dị ứng: **${member.allergies.join(", ")}**` : "";
  if (member) {
    lines.push(`Đối chiếu hồ sơ của **${member.name}** (${member.age > 0 ? `${member.age} tuổi` : member.relationship || "Thành viên"}${condStr}${allergyStr}):`);
  }

  if (analysis.matched.length > 0) {
    lines.push("\n**1. Thuốc trong tủ phù hợp với bệnh nền hiện tại:**");
    for (const item of analysis.matched) {
      lines.push(`• **${item.medicine.name}** (còn ${item.medicine.quantity} ${item.medicine.unit}): ${item.reason}`);
    }
  } else {
    lines.push("\n**1. Thuốc phù hợp bệnh nền trong tủ:** Chưa thấy thuốc khớp trực tiếp trong tủ thuốc hiện tại.");
  }

  if (analysis.asNeeded.length > 0) {
    lines.push("\n**2. Thuốc dự phòng triệu chứng có sẵn (chỉ dùng khi cần):**");
    for (const item of analysis.asNeeded) {
      lines.push(`• **${item.medicine.name}** (còn ${item.medicine.quantity} ${item.medicine.unit}): ${item.reason}`);
    }
  }

  const avoidAll = [...analysis.avoid, ...analysis.unrelated];
  if (avoidAll.length > 0) {
    lines.push("\n**3. Thuốc trong tủ KHÔNG phù hợp / cần tránh tự ý dùng:**");
    for (const item of avoidAll) {
      lines.push(`• **${item.medicine.name}**: ${item.reason}`);
    }
  }

  return lines.join("\n");
}
