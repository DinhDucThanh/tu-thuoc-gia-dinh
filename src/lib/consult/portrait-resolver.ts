export type PortraitArchetype =
  | "grandpa"
  | "grandma"
  | "adult_male"
  | "adult_female"
  | "boy"
  | "girl";

const ELDERLY_MALE_PHRASES = ["cụ ông", "ông"];
const ELDERLY_FEMALE_PHRASES = ["cụ bà", "bà"];
const ADULT_MALE_PHRASES = [
  "bác trai",
  "bố",
  "ba",
  "cha",
  "chú",
  "cậu",
  "dượng",
  "anh",
  "chồng",
  "nam",
];
const ADULT_FEMALE_PHRASES = [
  "bác gái",
  "mẹ",
  "má",
  "u",
  "cô",
  "dì",
  "thím",
  "mợ",
  "chị",
  "vợ",
  "nữ",
];
const CHILD_KEYWORDS = ["con", "bé", "cháu", "em"];

function tokenizeVietnamese(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .trim()
    .toLowerCase()
    .split(/[\s,.;:/()\-]+/)
    .filter(Boolean);
}

function matchesAnyPhrase(
  normalizedText: string,
  tokens: string[],
  phrases: string[],
): boolean {
  return phrases.some((phrase) => {
    if (phrase.includes(" ")) {
      const parts = phrase.split(" ");
      for (let i = 0; i <= tokens.length - parts.length; i += 1) {
        if (parts.every((part, idx) => tokens[i + idx] === part)) return true;
      }
      return normalizedText === phrase;
    }
    return tokens.includes(phrase);
  });
}

/** Tính số tuổi theo ngày sinh (YYYY-MM-DD) và ngày tham chiếu deterministic. */
export function computeAgeFromDob(
  dob?: string | null,
  todayIso?: string,
): number | undefined {
  if (!dob) return undefined;
  const [y, m, d] = dob.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  const refIso = todayIso && /^\d{4}-\d{2}-\d{2}$/.test(todayIso) ? todayIso : "2026-12-03";
  const [ty, tm, td] = refIso.split("-").map(Number);
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return Math.max(0, age);
}

/** Tự động gợi ý giới tính từ các vai trò tiếng Việt rõ giới tính. */
export function inferGenderFromRelationship(
  relationship?: string | null,
  name?: string | null,
): "male" | "female" | null {
  const relNorm = (relationship ?? "").trim().toLowerCase();
  const relTokens = tokenizeVietnamese(relationship);
  if (relTokens.length === 0) return null;

  if (matchesAnyPhrase(relNorm, relTokens, ELDERLY_FEMALE_PHRASES)) return "female";
  if (matchesAnyPhrase(relNorm, relTokens, ELDERLY_MALE_PHRASES)) return "male";
  if (matchesAnyPhrase(relNorm, relTokens, ADULT_FEMALE_PHRASES)) return "female";
  if (matchesAnyPhrase(relNorm, relTokens, ADULT_MALE_PHRASES)) return "male";

  if (matchesAnyPhrase(relNorm, relTokens, CHILD_KEYWORDS)) {
    const nameTokens = tokenizeVietnamese(name);
    if (relTokens.includes("gái") || nameTokens.includes("gái")) return "female";
    if (relTokens.includes("trai") || nameTokens.includes("trai")) return "male";
  }
  return null;
}

/** Chọn chân dung SVG phù hợp nhất từ vai trò, giới tính, độ tuổi và tên. */
export function resolvePortraitArchetype(params: {
  memberId?: string;
  name?: string | null;
  relationship?: string | null;
  age?: number;
  gender?: string | null;
}): PortraitArchetype {
  const { memberId, name, relationship, age, gender } = params;
  if (memberId === "member-minh") return "grandpa";
  if (memberId === "member-lan") return "grandma";
  if (memberId === "member-thanh") return "adult_male";
  if (memberId === "member-mai") return "adult_female";
  if (memberId === "member-an") return "boy";

  const relNorm = (relationship ?? "").trim().toLowerCase();
  const relTokens = tokenizeVietnamese(relationship);
  const nameTokens = tokenizeVietnamese(name);
  const hasFemaleChildHint =
    gender === "female" ||
    relTokens.includes("gái") ||
    nameTokens.includes("gái");

  if (matchesAnyPhrase(relNorm, relTokens, ELDERLY_MALE_PHRASES)) return "grandpa";
  if (matchesAnyPhrase(relNorm, relTokens, ELDERLY_FEMALE_PHRASES)) return "grandma";
  if (matchesAnyPhrase(relNorm, relTokens, ADULT_MALE_PHRASES)) return "adult_male";
  if (matchesAnyPhrase(relNorm, relTokens, ADULT_FEMALE_PHRASES)) return "adult_female";
  if (matchesAnyPhrase(relNorm, relTokens, CHILD_KEYWORDS)) {
    return hasFemaleChildHint ? "girl" : "boy";
  }

  if (typeof age === "number" && age >= 60) {
    return gender === "female" ? "grandma" : "grandpa";
  }
  if (typeof age === "number" && age > 0 && age <= 15) {
    return hasFemaleChildHint ? "girl" : "boy";
  }
  return gender === "female" ? "adult_female" : "adult_male";
}
