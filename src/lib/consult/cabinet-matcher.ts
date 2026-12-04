import type { HybridRagHit } from "@/lib/rag/hybrid-retrieval";
import type { FamilyMember, Medicine } from "@/types/medical";

export interface CabinetMedAssessment {
  medicine: Medicine;
  reason: string;
}

export interface CabinetAnalysisResult {
  focusLabel: string | null;
  matched: CabinetMedAssessment[];
  otherConditionMeds: CabinetMedAssessment[];
  asNeeded: CabinetMedAssessment[];
  avoid: CabinetMedAssessment[];
  unrelated: CabinetMedAssessment[];
  expandedRagQuery: string;
}

interface ConditionRule {
  labelVi: string;
  conditionPattern: RegExp;
  drugPattern: RegExp;
  note: string;
}

const CONDITION_RULES: ConditionRule[] = [
  { labelVi: "tăng huyết áp / tim mạch", conditionPattern: /(huyết áp|tim mạch)/u, drugPattern: /(amlodipine|amlor|perindopril|coversyl|losartan|telmisartan|micardis|valsartan|enalapril|nifedipine|adalat|indapamide|natrilix|spironolactone|hydrochlorothiazide|bisoprolol|concor|digoxin|kiểm soát huyết áp|tăng huyết áp)/u, note: "Phù hợp kiểm soát huyết áp / tim mạch." },
  { labelVi: "đau dạ dày / trào ngược", conditionPattern: /(dạ dày|loét|trào ngược|đầy hơi)/u, drugPattern: /(omeprazole|esomeprazole|nexium|pantoprazole|rabeprazole|pariet|famotidine|sucralfate|gaviscon|phosphalugel|yumangel|itopride|simethicone|bảo vệ niêm mạc dạ dày|giảm trào ngược|đau dạ dày)/u, note: "Phù hợp bảo vệ niêm mạc và giảm triệu chứng dạ dày." },
  { labelVi: "tiểu đường", conditionPattern: /(tiểu đường|đái tháo đường|đường huyết)/u, drugPattern: /(metformin|glucophage|gliclazide|diamicron|glimepiride|amaryl|sitagliptin|januvia|empagliflozin|jardiance|dapagliflozin|forxiga|acarbose|insulin|tiểu đường|đường huyết)/u, note: "Phù hợp kiểm soát đường huyết." },
  { labelVi: "mỡ máu", conditionPattern: /(mỡ máu|cholesterol|lipid)/u, drugPattern: /(atorvastatin|rosuvastatin|lipitor|crestor|fenofibrate|lipanthyl|mỡ máu)/u, note: "Phù hợp kiểm soát mỡ máu." },
  { labelVi: "bệnh gout / axit uric", conditionPattern: /(gout|gút|axit uric)/u, drugPattern: /(colchicine|allopurinol|febuxostat|uloric|etoricoxib|arcoxia|gout|axit uric)/u, note: "Phù hợp kiểm soát cơn đau gout hoặc hạ axit uric." },
  { labelVi: "xương khớp / giãn cơ / loãng xương", conditionPattern: /(xương khớp|thoái hóa khớp|đau khớp|căng cơ|vai gáy|loãng xương)/u, drugPattern: /(glucosamine|canxi|calcium|eperisone|myonal|celecoxib|etoricoxib|meloxicam|diclofenac|thoái hóa khớp|loãng xương|giãn cơ)/u, note: "Phù hợp hỗ trợ điều trị xương khớp hoặc co cứng cơ." },
  { labelVi: "rối loạn tiền đình / chóng mặt / mất ngủ", conditionPattern: /(tiền đình|chóng mặt|hoa mắt|đau nửa đầu|mất ngủ)/u, drugPattern: /(betahistine|betaserc|cinnarizine|stugeron|flunarizine|sibelium|rotunda|melatonin|magie b6|hoạt huyết|ginkgo|tiền đình|mất ngủ)/u, note: "Phù hợp hỗ trợ giảm chóng mặt tiền đình hoặc rối loạn giấc ngủ." },
  { labelVi: "táo bón", conditionPattern: /(táo bón)/u, drugPattern: /(lactulose|duphalac|bisacodyl|dulcolax|táo bón)/u, note: "Phù hợp hỗ trợ làm mềm phân và cải thiện táo bón." },
  { labelVi: "bệnh tuyến giáp", conditionPattern: /(tuyến giáp|suy giáp|cường giáp)/u, drugPattern: /(levothyroxine|thyrozol|methimazole|thiamazole|tuyến giáp)/u, note: "Phù hợp điều hòa hormone tuyến giáp theo đơn." },
  { labelVi: "kiểm soát cân nặng / béo phì", conditionPattern: /(béo phì|thừa cân|giảm cân)/u, drugPattern: /(orlistat|xenical|béo phì|giảm cân)/u, note: "Chỉ dùng theo hướng dẫn bác sĩ để kiểm soát cân nặng." },
  { labelVi: "tiêu chảy / rối loạn tiêu hóa", conditionPattern: /(tiêu chảy|đi ngoài)/u, drugPattern: /(oresol|smecta|berberin|enterogermina|biogaia|loperamide|kẽm|zinc|tiêu chảy|men vi sinh)/u, note: "Phù hợp hỗ trợ cầm tiêu chảy và bù điện giải." },
  { labelVi: "ho / viêm họng / hen", conditionPattern: /(ho|đờm|viêm họng|đau họng|hen|nghẹt mũi)/u, drugPattern: /(acetylcysteine|acemuc|ambroxol|mucosolvan|bromhexine|dextromethorphan|eugica|bảo thanh|prospan|astex|montelukast|symbicort|budesonide|salbutamol|oxymetazoline|otrivin|trị ho|long đờm)/u, note: "Phù hợp hỗ trợ giảm ho, thông đường thở." },
  { labelVi: "dị ứng / sổ mũi / mề đay", conditionPattern: /(dị ứng|sổ mũi|mề đay|ngứa)/u, drugPattern: /(loratadine|cetirizine|desloratadine|aerius|levocetirizine|xyzal|fexofenadine|telfast|chlorpheniramine|kháng histamin|sổ mũi)/u, note: "Phù hợp giảm triệu chứng dị ứng." },
  { labelVi: "bệnh ngoài da / nhiễm nấm / mắt", conditionPattern: /(nấm da|hắc lào|chàm|zona|herpes|viêm da|đau mắt|khô mắt)/u, drugPattern: /(ketoconazole|nizoral|hydrocortisone|betamethasone|mupirocin|fucidin|acyclovir|tobramycin|tobrex|nước mắt nhân tạo|nacl|betadine|povidone)/u, note: "Phù hợp điều trị tại chỗ các triệu chứng ngoài da hoặc mắt." },
  { labelVi: "sốt / đau nhẹ", conditionPattern: /(sốt|đau đầu|nhức đầu|hạ sốt)/u, drugPattern: /(paracetamol|hapacol|panadol|efferalgan|hạ sốt)/u, note: "Phù hợp hạ sốt, giảm đau nhẹ (ít kích ứng dạ dày hơn NSAID)." },
];

export function isCabinetOrMemberConditionQuery(
  qLower: string,
  hasExplicitDrugInQuery: boolean,
  member: FamilyMember | null | undefined,
): boolean {
  if (hasExplicitDrugInQuery) return false;
  if (/(trong tủ|tủ thuốc|đang có|hiện có|có sẵn|thuốc nào trong nhà|loại thuốc nào|uống thuốc nào|uống thuốc gì|uống loại nào|bệnh của|bệnh nền|tình trạng của|hợp với)/u.test(qLower)) {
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
  const otherConditionMeds: CabinetMedAssessment[] = [];
  const asNeeded: CabinetMedAssessment[] = [];
  const avoid: CabinetMedAssessment[] = [];
  const unrelated: CabinetMedAssessment[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const qLower = question.toLowerCase();
  const memberChronicLower = (member?.chronicConditions ?? []).join(" ").toLowerCase();
  const explicitRules = CONDITION_RULES.filter((r) => r.conditionPattern.test(qLower));
  const focusLabel =
    explicitRules.length > 0 ? Array.from(new Set(explicitRules.map((r) => r.labelVi))).join(", ") : null;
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

    if (explicitRules.length > 0) {
      const focusHit = explicitRules.find((r) => r.drugPattern.test(haystack));
      if (focusHit) {
        const instr = med.usageInstructions ? ` Cách dùng đã lưu: ${med.usageInstructions}` : "";
        matched.push({ medicine: med, reason: `${focusHit.note}${instr}` });
        continue;
      }
      const otherHit = CONDITION_RULES.find(
        (r) => r.conditionPattern.test(memberChronicLower) && r.drugPattern.test(haystack),
      );
      if (otherHit) {
        otherConditionMeds.push({
          medicine: med,
          reason: `Dùng cho bệnh nền khác (${otherHit.labelVi}), KHÔNG phải thuốc điều trị ${focusLabel}.`,
        });
        continue;
      }
      if (/(paracetamol|hapacol|panadol|oresol)/.test(haystack)) {
        asNeeded.push({
          medicine: med,
          reason: `Chỉ dùng dự phòng khi sốt hoặc đau nhẹ (an toàn cho dạ dày hơn nhóm giảm đau chống viêm), KHÔNG phải thuốc điều trị ${focusLabel}.`,
        });
        continue;
      }
      unrelated.push({
        medicine: med,
        reason: `Đang có trong tủ cho mục đích khác (${med.category || med.mainPurpose}), KHÔNG dùng cho ${focusLabel} và không tự ý uống.`,
      });
      continue;
    }

    const generalHit = CONDITION_RULES.find(
      (r) => r.conditionPattern.test(memberChronicLower) && r.drugPattern.test(haystack),
    );
    if (generalHit) {
      const instr = med.usageInstructions ? ` Cách dùng đã lưu: ${med.usageInstructions}` : "";
      matched.push({ medicine: med, reason: `${generalHit.note}${instr}` });
      continue;
    }
    if (/(paracetamol|hapacol|panadol|oresol)/.test(haystack)) {
      const instr = med.usageInstructions ? ` ${med.usageInstructions}` : "";
      asNeeded.push({
        medicine: med,
        reason: `Chỉ dùng dự phòng khi có triệu chứng sốt hoặc đau nhẹ (an toàn cho dạ dày hơn nhóm giảm đau chống viêm).${instr}`,
      });
      continue;
    }
    unrelated.push({
      medicine: med,
      reason: `Thuốc dùng cho mục đích khác (${med.category || med.mainPurpose}), không thuộc bệnh nền của ${label}; không tự ý dùng.`,
    });
  }

  const expandedRagQuery =
    focusLabel && matched.length === 0
      ? question
      : Array.from(
          new Set([
            ...(matched.length > 0 ? matched : asNeeded).map((x) => `${x.medicine.name} ${x.medicine.genericName}`.trim()),
            ...(focusLabel ? [focusLabel] : (member?.chronicConditions ?? [])),
          ]),
        )
          .join(" ")
          .trim() || question;

  return { focusLabel, matched, otherConditionMeds, asNeeded, avoid, unrelated, expandedRagQuery };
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

  const targetTitle = analysis.focusLabel
    ? `thuốc điều trị **${analysis.focusLabel}**`
    : "bệnh nền hiện tại";

  if (analysis.matched.length > 0) {
    lines.push(`\n**1. Thuốc trong tủ phù hợp cho ${analysis.focusLabel ?? "bệnh nền hiện tại"}:**`);
    for (const item of analysis.matched) {
      lines.push(`• **${item.medicine.name}** (còn ${item.medicine.quantity} ${item.medicine.unit}): ${item.reason}`);
    }
  } else {
    lines.push(
      `\n**1. Thuốc trong tủ cho ${analysis.focusLabel ?? "tình trạng đang hỏi"}:** Hiện tủ thuốc gia đình **chưa có** ${targetTitle}. Bạn nên trao đổi trực tiếp với bác sĩ để được kê đơn phù hợp.`,
    );
  }

  if (analysis.focusLabel) {
    const otherMeds = [...analysis.otherConditionMeds, ...analysis.asNeeded, ...analysis.unrelated];
    if (otherMeds.length > 0) {
      lines.push(`\n**2. Thuốc đang có trong tủ cho mục đích khác (KHÔNG phải thuốc điều trị ${analysis.focusLabel}):**`);
      for (const item of otherMeds) {
        lines.push(`• **${item.medicine.name}** (còn ${item.medicine.quantity} ${item.medicine.unit}): ${item.reason}`);
      }
    }
  } else {
    if (analysis.asNeeded.length > 0) {
      lines.push("\n**2. Thuốc dự phòng triệu chứng có sẵn (chỉ dùng khi cần):**");
      for (const item of analysis.asNeeded) {
        lines.push(`• **${item.medicine.name}** (còn ${item.medicine.quantity} ${item.medicine.unit}): ${item.reason}`);
      }
    }
    if (analysis.unrelated.length > 0) {
      lines.push("\n**3. Thuốc trong tủ cho mục đích khác (không tự ý dùng):**");
      for (const item of analysis.unrelated) {
        lines.push(`• **${item.medicine.name}**: ${item.reason}`);
      }
    }
  }

  if (analysis.avoid.length > 0 || (member?.allergies?.length ?? 0) > 0) {
    lines.push("\n**Lưu ý không được dùng / cần tránh:**");
    for (const item of analysis.avoid) {
      lines.push(`• **${item.medicine.name}**: ${item.reason}`);
    }
    if (member?.allergies?.length) {
      lines.push(`• Hồ sơ ghi nhận dị ứng **${member.allergies.join(", ")}** — tuyệt đối tránh thuốc có chứa hoạt chất hoặc nhóm này.`);
    }
  }

  return lines.join("\n");
}
