import type { DrugDocumentItem } from "@/types/medical";

export type SearchMode = "hybrid" | "vector" | "keyword";

export interface ScoredDocument extends DrugDocumentItem {
  vectorScore: number;
  keywordScore: number;
  combinedScore: number;
}

export const TEST_QUERIES = [
  "dị ứng penicillin augmentin",
  "sốt trẻ em hapacol paracetamol",
  "tương tác ibuprofen aspirin",
  "quên cữ metformin",
];

/** Tính điểm ngữ nghĩa Vector, từ khóa tsvector và điểm kết hợp RRF. */
export function scoreDocument(
  doc: DrugDocumentItem,
  query: string,
  mode: SearchMode,
): ScoredDocument {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return {
      ...doc,
      vectorScore: doc.baseVectorScore,
      keywordScore: 0.72,
      combinedScore: Number(
        (doc.baseVectorScore * 0.65 + 0.72 * 0.35).toFixed(2),
      ),
    };
  }

  const haystack =
    `${doc.title} ${doc.genericName} ${doc.summary} ${doc.keywords.join(" ")}`.toLowerCase();
  const hits = tokens.filter((t) => haystack.includes(t)).length;
  const keywordScore = Number(
    Math.min(0.98, 0.25 + (hits / tokens.length) * 0.73).toFixed(2),
  );
  const vectorScore = Number(
    Math.min(
      0.99,
      Math.max(0.45, doc.baseVectorScore - (hits === 0 ? 0.28 : 0)),
    ).toFixed(2),
  );

  const combinedScore =
    mode === "vector"
      ? vectorScore
      : mode === "keyword"
        ? keywordScore
        : Number((vectorScore * 0.6 + keywordScore * 0.4).toFixed(2));

  return { ...doc, vectorScore, keywordScore, combinedScore };
}
