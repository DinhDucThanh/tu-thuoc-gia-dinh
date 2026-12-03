import { cn } from "@/lib/utils";

interface FamilyPortraitProps {
  memberId?: string;
  relationship?: string | null;
  age?: number;
  gender?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASS: Record<NonNullable<FamilyPortraitProps["size"]>, string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

function resolveArchetype(
  memberId?: string,
  relationship?: string | null,
  age?: number,
  gender?: string | null,
): "grandpa" | "grandma" | "child" | "adult" {
  if (memberId === "member-minh") return "grandpa";
  if (memberId === "member-lan") return "grandma";
  if (memberId === "member-an") return "child";

  const rel = (relationship ?? "").toLowerCase();
  if (rel.includes("ông")) return "grandpa";
  if (rel.includes("bà")) return "grandma";
  if (rel.includes("bé") || rel.includes("con") || rel.includes("cháu")) {
    return "child";
  }
  if (typeof age === "number" && age > 0 && age <= 14) return "child";
  if (typeof age === "number" && age >= 55) {
    return gender === "female" ? "grandma" : "grandpa";
  }
  return "adult";
}

/** Chân dung minh họa cho thành viên theo vai trò/độ tuổi (Ông, Bà, Bố/Mẹ, Bé). */
export function FamilyPortrait({
  memberId,
  relationship,
  age,
  gender,
  size = "md",
  className,
}: FamilyPortraitProps) {
  const cls = cn("shrink-0 rounded-full overflow-hidden", SIZE_CLASS[size], className);
  const archetype = resolveArchetype(memberId, relationship, age, gender);

  if (archetype === "grandpa") {
    return (
      <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
        <circle cx="32" cy="32" r="32" fill="#E3ECE6" />
        <path d="M12 64c2-12 10-18 20-18s18 6 20 18Z" fill="#1B4332" />
        <path d="M26 46l6 7 6-7" fill="#FFFDF9" />
        <circle cx="32" cy="30" r="13" fill="#F2C8A8" />
        <path d="M19 28c1-10 7-14 13-14s12 4 13 14c-3-4-8-6-13-6s-10 2-13 6Z" fill="#D9D7D2" />
        <circle cx="26.5" cy="30" r="4" fill="none" stroke="#14281D" strokeWidth="1.8" />
        <circle cx="37.5" cy="30" r="4" fill="none" stroke="#14281D" strokeWidth="1.8" />
        <path d="M30.5 30h3" stroke="#14281D" strokeWidth="1.8" />
        <circle cx="26.5" cy="30" r="1.2" fill="#14281D" />
        <circle cx="37.5" cy="30" r="1.2" fill="#14281D" />
        <path d="M27 37c2 1.8 8 1.8 10 0" fill="none" stroke="#C8C4BE" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M28.5 38.5c2.2 1.6 4.8 1.6 7 0" fill="none" stroke="#8F5536" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (archetype === "grandma") {
    return (
      <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
        <circle cx="32" cy="32" r="32" fill="#F5E7DC" />
        <circle cx="32" cy="14" r="7.5" fill="#C9C5BF" />
        <path d="M12 64c2-12 10-18 20-18s18 6 20 18Z" fill="#C85A32" />
        <path d="M25 46c3 4 11 4 14 0" fill="none" stroke="#FFFDF9" strokeWidth="2.2" />
        <circle cx="32" cy="30.5" r="13" fill="#F4CBB0" />
        <path d="M19 29c1-9 7-13 13-13s12 4 13 13c-3-4-7-6-13-6s-10 2-13 6Z" fill="#DEDAD3" />
        <circle cx="19" cy="34" r="2" fill="#FFFDF9" />
        <circle cx="45" cy="34" r="2" fill="#FFFDF9" />
        <circle cx="27" cy="30.5" r="1.4" fill="#14281D" />
        <circle cx="37" cy="30.5" r="1.4" fill="#14281D" />
        <path d="M28 37c2.4 2 5.6 2 8 0" fill="none" stroke="#8F5536" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (archetype === "adult") {
    return (
      <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
        <circle cx="32" cy="32" r="32" fill="#ECE5D8" />
        <path d="M11 64c2-12 11-18 21-18s19 6 21 18Z" fill="#2C5942" />
        <path d="M26 46l6 8 6-8" fill="#EFECE4" />
        <circle cx="32" cy="30" r="13.2" fill="#ECC09C" />
        <path d="M18.5 28c1-10.5 7-15 13.5-15 7.5 0 13 5 13.5 15-3.5-4.2-8-6-13.5-6-5.5 0-10 1.8-13.5 6Z" fill="#1E2B22" />
        <circle cx="27" cy="30.5" r="1.5" fill="#14281D" />
        <circle cx="37" cy="30.5" r="1.5" fill="#14281D" />
        <path d="M28 37.5c2.4 1.8 5.6 1.8 8 0" fill="none" stroke="#7A4429" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill="#F7ECD0" />
      <path d="M14 64c2-11 9-16 18-16s16 5 18 16Z" fill="#C85A32" />
      <path d="M20 55h24" stroke="#F7ECD0" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="32" r="12.5" fill="#F6D1B4" />
      <path d="M19.5 29c1.5-8.5 6.5-12.5 12.5-12.5s11 4 12.5 12.5l-4-2.5-4 3-4.5-3-4.5 3-4-3Z" fill="#26332B" />
      <circle cx="24" cy="35" r="2.2" fill="#E89174" opacity="0.45" />
      <circle cx="40" cy="35" r="2.2" fill="#E89174" opacity="0.45" />
      <circle cx="27.5" cy="31.5" r="1.5" fill="#14281D" />
      <circle cx="36.5" cy="31.5" r="1.5" fill="#14281D" />
      <path d="M28 37.5c2.2 2.4 5.8 2.4 8 0" fill="none" stroke="#8F5536" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
