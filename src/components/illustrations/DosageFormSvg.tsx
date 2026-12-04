import { cn } from "@/lib/utils";

export type DosageForm = "tablet" | "capsule" | "sachet" | "syrup";

const SIZE_MAP: Record<"sm" | "md" | "lg", string> = {
  sm: "h-7 w-7",
  md: "h-10 w-10",
  lg: "h-14 w-14",
};

const FORM_LABEL: Record<DosageForm, string> = {
  tablet: "Viên nén",
  capsule: "Viên nang",
  sachet: "Gói bột pha",
  syrup: "Chai siro",
};

/** Xác định dạng bào chế trực quan từ tên thuốc và đơn vị tính. */
export function inferDosageForm(medicineName: string, unit: string): DosageForm {
  const source = `${medicineName} ${unit}`.toLowerCase();
  if (/(gói|bột pha|cốm|smecta|oresol|acemuc|bio-acimin|trà hòa tan)/.test(source)) {
    return "sachet";
  }
  if (/(chai|lọ|ml|siro|sirô|ống|bổ phế|prospan|dung dịch|hỗn dịch)/.test(source)) {
    return "syrup";
  }
  if (/(nang|omeprazol|esomeprazol|eugica|boganic|cumargold|omega|amlor|cebraton|augmentin)/.test(source)) {
    return "capsule";
  }
  return "tablet";
}

export function getDosageFormLabel(form: DosageForm): string {
  return FORM_LABEL[form];
}

interface DosageFormSvgProps {
  form: DosageForm;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Minh họa dạng bào chế thuốc bằng SVG xúc giác (viên nén, nang, gói, siro). */
export function DosageFormSvg({
  form,
  size = "md",
  className,
}: DosageFormSvgProps) {
  const cls = cn("shrink-0", SIZE_MAP[size], className);

  if (form === "capsule") {
    return (
      <svg viewBox="0 0 80 80" className={cls} aria-hidden="true">
        <ellipse cx="40" cy="64" rx="22" ry="5" fill="#14281D" opacity="0.1" />
        <g transform="rotate(-32 40 40)">
          <rect x="14" y="25" width="52" height="30" rx="15" fill="#FFFDF9" stroke="#14281D" strokeWidth="2.5" />
          <path d="M40 25h11a15 15 0 0 1 0 30H40V25Z" fill="#C85A32" stroke="#14281D" strokeWidth="2.5" />
          <line x1="40" y1="25" x2="40" y2="55" stroke="#14281D" strokeWidth="2.5" />
          <path d="M23 32h11" stroke="#D9D1C3" strokeWidth="3" strokeLinecap="round" />
          <path d="M46 32h7" stroke="#F4B69E" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (form === "sachet") {
    return (
      <svg viewBox="0 0 80 80" className={cls} aria-hidden="true">
        <ellipse cx="40" cy="68" rx="22" ry="4.5" fill="#14281D" opacity="0.1" />
        <path
          d="M21 15l5 3 5-3 5 3 4-3 4 3 5-3 5 3 5-3v50l-5-3-5 3-5-3-4 3-4-3-5 3-5-3-5 3V15Z"
          fill="#FFFDF9"
          stroke="#14281D"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="25" y="25" width="30" height="28" rx="4" fill="#FBF0EA" stroke="#C85A32" strokeWidth="2" />
        <rect x="25" y="25" width="30" height="9" rx="2" fill="#C85A32" />
        <line x1="31" y1="41" x2="49" y2="41" stroke="#14281D" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="34" y1="47" x2="46" y2="47" stroke="#425449" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (form === "syrup") {
    return (
      <svg viewBox="0 0 80 80" className={cls} aria-hidden="true">
        <ellipse cx="38" cy="68" rx="24" ry="4.5" fill="#14281D" opacity="0.1" />
        <rect x="25" y="10" width="20" height="10" rx="3" fill="#1B4332" stroke="#14281D" strokeWidth="2.2" />
        <path
          d="M28 20h14l7 9v33a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5V29l7-9Z"
          fill="#C85A32"
          stroke="#14281D"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="24" y="34" width="22" height="22" rx="3" fill="#FFFDF9" stroke="#14281D" strokeWidth="1.8" />
        <path d="M35 39v12M29 45h12" stroke="#1B4332" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M53 50h14l-2 16H55l-2-16Z"
          fill="#EFECE4"
          stroke="#14281D"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <line x1="56" y1="57" x2="64" y2="57" stroke="#C85A32" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 80 80" className={cls} aria-hidden="true">
      <ellipse cx="40" cy="65" rx="22" ry="5" fill="#14281D" opacity="0.1" />
      <circle cx="40" cy="39" r="22" fill="#EFECE4" stroke="#14281D" strokeWidth="2.5" />
      <circle cx="40" cy="37" r="18" fill="#FFFDF9" />
      <path d="M26 29l28 16" stroke="#1B4332" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M27 25a16 16 0 0 1 18-3" fill="none" stroke="#C85A32" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
