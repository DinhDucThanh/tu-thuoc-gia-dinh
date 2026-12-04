import type { HybridRagHit } from "@/lib/rag/hybrid-retrieval";
import type { ChatSafetyAlert, FamilyMember, Medicine } from "@/types/medical";

export interface DdiResponseShape {
  has_duplicate?: boolean;
  duplicate_alerts?: { warning_vi: string }[];
  ddi_alerts?: {
    drug_a: string;
    drug_b: string;
    severity_vi: string;
    mechanism_vi: string;
    recommendation_vi: string;
  }[];
  top_factors_vi?: string[];
}

const KNOWN_QUERY_DRUGS: { pattern: RegExp; canonical: string }[] = [
  { pattern: /hapacol/, canonical: "Hapacol 500" },
  { pattern: /panadol extra/, canonical: "Panadol Extra" },
  { pattern: /tiffy/, canonical: "Tiffy Dey" },
  { pattern: /decolgen/, canonical: "Decolgen Forte" },
  { pattern: /alaxan/, canonical: "Alaxan" },
  { pattern: /aspirin/, canonical: "Aspirin 81mg" },
  { pattern: /ibuprofen/, canonical: "Ibuprofen" },
  { pattern: /diclofenac/, canonical: "Diclofenac" },
  { pattern: /meloxicam/, canonical: "Meloxicam" },
  { pattern: /celecoxib/, canonical: "Celecoxib" },
  { pattern: /warfarin|sintrom/, canonical: "Warfarin" },
  { pattern: /clopidogrel|plavix/, canonical: "Clopidogrel" },
  { pattern: /hoạt huyết dưỡng não|hoat huyet duong nao|ginkgo/, canonical: "Hoạt huyết dưỡng não Traphaco" },
  { pattern: /coversyl|perindopril/, canonical: "Coversyl" },
  { pattern: /losartan/, canonical: "Losartan" },
  { pattern: /amlodipine|amlor/, canonical: "Amlodipine" },
  { pattern: /concor|bisoprolol/, canonical: "Concor" },
  { pattern: /metformin|glucophage/, canonical: "Metformin" },
  { pattern: /gliclazide|diamicron/, canonical: "Gliclazide" },
  { pattern: /omeprazole/, canonical: "Omeprazole 20mg" },
  { pattern: /esomeprazole|nexium/, canonical: "Esomeprazole" },
  { pattern: /gaviscon/, canonical: "Gaviscon" },
  { pattern: /smecta/, canonical: "Smecta" },
  { pattern: /berberin/, canonical: "Berberin" },
  { pattern: /bảo thanh|bao thanh|cam thảo|glycyrrhiza/, canonical: "Bảo Thanh" },
  { pattern: /boganic|atiso/, canonical: "Boganic" },
  { pattern: /medrol|methylprednisolone/, canonical: "Medrol" },
  { pattern: /augmentin|klamentin/, canonical: "Augmentin" },
  { pattern: /amoxicillin/, canonical: "Amoxicillin" },
  { pattern: /clarithromycin/, canonical: "Clarithromycin" },
  { pattern: /ciprofloxacin/, canonical: "Ciprofloxacin" },
  { pattern: /atorvastatin|lipitor/, canonical: "Atorvastatin" },
  { pattern: /rosuvastatin|crestor/, canonical: "Rosuvastatin" },
];

export function extractMentionedDrugsFromQuery(qLower: string): string[] {
  const matched: string[] = [];
  for (const item of KNOWN_QUERY_DRUGS) {
    if (item.pattern.test(qLower) && !matched.includes(item.canonical)) {
      matched.push(item.canonical);
    }
  }
  return matched;
}

export function checkMemberSafety(
  qLower: string,
  member: FamilyMember | null | undefined,
  extraIngredients: string[] = [],
): ChatSafetyAlert | undefined {
  if (!member) return undefined;
  const allergies = member.allergies ?? [];
  const chronic = member.chronicConditions ?? [];
  const label = member.shortName || member.name;
  const safetyHaystack = `${qLower} ${extraIngredients.join(" ").toLowerCase()}`;

  const directAllergy = allergies.find((a) => safetyHaystack.includes(a.toLowerCase()));
  const betaLactamCross =
    /(augmentin|klamentin|amoxicillin|ampicillin|penicillin|cefixime|cefuroxime|cephalexin)/.test(safetyHaystack) &&
    allergies.some((a) => a.toLowerCase().includes("penicillin"));
  const nsaidAllergy =
    /(aspirin|ibuprofen|diclofenac|meloxicam|celecoxib|etoricoxib|alaxan)/.test(safetyHaystack) &&
    allergies.some((a) => /(aspirin|nsaid)/.test(a.toLowerCase()));

  if (directAllergy || betaLactamCross || nsaidAllergy) {
    const allergen = directAllergy ?? (betaLactamCross ? "Penicillin" : "Aspirin / NSAID");
    return {
      level: "danger",
      title: `Cảnh báo dị ứng: ${label} dị ứng ${allergen}`,
      detail: `Hồ sơ của ${member.name} ghi nhận dị ứng ${allergen}. Không tự ý dùng thuốc chứa hoạt chất hoặc nhóm phản ứng chéo này.`,
    };
  }

  const heavyNsaidOrSteroid = /(ibuprofen|aspirin|diclofenac|meloxicam|celecoxib|etoricoxib|alaxan|voltaren|medrol|methylprednisolone|cam thảo|bảo thanh)/.test(safetyHaystack);
  const vulnerableChronic = chronic.some((c) => /(dạ dày|loét|trào ngược|huyết áp|suy thận|hen)/.test(c.toLowerCase()));
  if (heavyNsaidOrSteroid && vulnerableChronic && !qLower.includes("khi nào cần hỏi")) {
    return {
      level: "warning",
      title: `Thận trọng bệnh nền của ${label}`,
      detail: `${label} có bệnh nền (${chronic.join(", ")}). Nhóm thuốc hỏi tới có thể kích ứng niêm mạc dạ dày, tăng huyết áp hoặc ảnh hưởng chức năng thận.`,
    };
  }
  return undefined;
}

export function resolveDdiSafetyAlert(ddiRes: DdiResponseShape | null): ChatSafetyAlert | undefined {
  if (!ddiRes) return undefined;
  if (ddiRes.duplicate_alerts?.length) {
    return {
      level: "danger",
      title: "Phát hiện trùng hoạt chất trong tủ thuốc",
      detail: ddiRes.duplicate_alerts[0].warning_vi,
    };
  }
  const major = ddiRes.ddi_alerts?.find((a) => a.severity_vi === "Nghiêm trọng");
  if (major) {
    return {
      level: "danger",
      title: `Cảnh báo tương tác Nghiêm trọng: ${major.drug_a} + ${major.drug_b}`,
      detail: `${major.mechanism_vi} ${major.recommendation_vi}`,
    };
  }
  const moderate = ddiRes.ddi_alerts?.find((a) => a.severity_vi === "Trung bình");
  if (moderate) {
    return {
      level: "warning",
      title: `Cảnh báo tương tác Trung bình: ${moderate.drug_a} + ${moderate.drug_b}`,
      detail: `${moderate.mechanism_vi} ${moderate.recommendation_vi}`,
    };
  }
  return undefined;
}

export function isMedicalOrCabinetQuery(
  qLower: string,
  hits: HybridRagHit[],
  medicines: Medicine[],
  extractedDrugsCount = 0,
): boolean {
  if (extractedDrugsCount > 0) return true;
  const medKeywords = /(?<![\p{L}\p{N}])(?:thuốc|liều|uống|đau|sốt|ho|viêm|bệnh|nhức|cảm|cúm|nôn|tiêu chảy|táo bón|mất ngủ|vitamin|thảo dược|bác sĩ|dược sĩ|dược thư|chống chỉ định|tác dụng phụ|dạ dày|huyết áp|tiểu đường|dị ứng|tương tác|hạn dùng|bảo quản|quên thuốc|quên liều|quên cữ|bỏ liều|cữ|tủ thuốc|hoạt chất|kháng sinh|giảm đau|hạ sốt|ginkgo|hoạt huyết|paracetamol|hapacol|panadol|tiffy|decolgen|alaxan|ibuprofen|diclofenac|meloxicam|celecoxib|aspirin|warfarin|clopidogrel|plavix|augmentin|klamentin|amoxicillin|azithromycin|cefixime|cefuroxime|cephalexin|ciprofloxacin|levofloxacin|clarithromycin|metronidazole|omeprazole|esomeprazole|pantoprazole|gaviscon|phosphalugel|yumangel|smecta|berberin|loperamide|domperidone|enterogermina|oresol|amlodipine|coversyl|perindopril|losartan|bisoprolol|concor|furosemide|atorvastatin|rosuvastatin|metformin|glucophage|gliclazide|diamicron|levothyroxine|allopurinol|medrol|methylprednisolone|acetylcysteine|ambroxol|eugica|bảo thanh|salbutamol|fexofenadine|loratadine|boganic|cumargold|curcumin|no-spa)(?![\p{L}\p{N}])/u;
  if (medKeywords.test(qLower)) return true;
  if (medicines.some((m) => qLower.includes(m.name.toLowerCase().split(" ")[0]))) return true;
  return Boolean(hits[0] && (hits[0].vector_score >= 0.58 || hits[0].keyword_score >= 1.2));
}
