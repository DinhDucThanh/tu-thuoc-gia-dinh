import type { DdiAlert, Medicine } from "@/types/medical";

/** Mốc ngày tham chiếu cố định giúp render ổn định với Next.js Cache Components. */
export const REFERENCE_DATE_ISO = "2026-12-03";

/** Tính số ngày còn lại đến hạn sử dụng theo ngày chuẩn YYYY-MM-DD. */
export function getDaysUntilExpiry(expiryDate: string): number {
  const [refY, refM, refD] = REFERENCE_DATE_ISO.split("-").map(Number);
  const [expY, expM, expD] = expiryDate.split("-").map(Number);
  if (!expY || !expM || !expD) return 999;
  const refUtc = Date.UTC(refY, refM - 1, refD);
  const expUtc = Date.UTC(expY, expM - 1, expD);
  return Math.round((expUtc - refUtc) / (1000 * 60 * 60 * 24));
}

export const INITIAL_MEDICINES: Medicine[] = [
  {
    id: "med-hapacol",
    name: "Hapacol 250mg (gói)",
    genericName: "Paracetamol",
    category: "Hạ sốt - Giảm đau nhi",
    strength: "250mg",
    quantity: 4,
    unit: "gói",
    minStockAlert: 5,
    expiryDate: "2026-12-10",
    storageLocation: "Ngăn 1 - Thuốc cho bé",
    usageInstructions: "Pha với nước ấm, uống cách nhau tối thiểu 4–6 giờ khi sốt ≥ 38.5°C.",
  },
  {
    id: "med-augmentin",
    name: "Augmentin 625mg",
    genericName: "Amoxicillin + Clavulanic acid",
    category: "Kháng sinh (Cảnh báo dị ứng)",
    strength: "500mg/125mg",
    quantity: 6,
    unit: "viên",
    minStockAlert: 4,
    expiryDate: "2026-12-15",
    storageLocation: "Ngăn 3 - Thuốc kê đơn",
    usageInstructions: "Uống ngay đầu bữa ăn theo đơn bác sĩ. Chống chỉ định người dị ứng Penicillin.",
  },
  {
    id: "med-panadol",
    name: "Panadol Extra 500mg",
    genericName: "Paracetamol + Caffeine",
    category: "Giảm đau - Hạ sốt",
    strength: "500mg/65mg",
    quantity: 12,
    unit: "viên",
    minStockAlert: 6,
    expiryDate: "2026-12-27",
    storageLocation: "Ngăn 2 - Giảm đau chung",
    usageInstructions: "Uống 1 viên/lần sau ăn, không quá 8 viên trong 24 giờ.",
  },
  {
    id: "med-amlodipine",
    name: "Amlodipine 5mg",
    genericName: "Amlodipine besylate",
    category: "Tim mạch - Huyết áp",
    strength: "5mg",
    quantity: 24,
    unit: "viên",
    minStockAlert: 7,
    expiryDate: "2027-06-15",
    storageLocation: "Hộp thuốc Ông Minh",
    usageInstructions: "Uống 1 viên vào buổi sáng hằng ngày, theo dõi huyết áp định kỳ.",
  },
  {
    id: "med-metformin",
    name: "Metformin 850mg",
    genericName: "Metformin hydrochloride",
    category: "Đái tháo đường",
    strength: "850mg",
    quantity: 18,
    unit: "viên",
    minStockAlert: 8,
    expiryDate: "2027-04-20",
    storageLocation: "Hộp thuốc Ông Minh",
    usageInstructions: "Uống trong hoặc ngay sau bữa ăn để giảm kích ứng tiêu hóa.",
  },
  {
    id: "med-omeprazole",
    name: "Omeprazole 20mg",
    genericName: "Omeprazole",
    category: "Tiêu hóa - Dạ dày",
    strength: "20mg",
    quantity: 15,
    unit: "viên",
    minStockAlert: 5,
    expiryDate: "2027-05-18",
    storageLocation: "Ngăn 2 - Dạ dày",
    usageInstructions: "Uống nguyên viên trước bữa ăn 30 phút.",
  },
  {
    id: "med-ibuprofen",
    name: "Ibuprofen 400mg",
    genericName: "Ibuprofen",
    category: "Kháng viêm NSAID",
    strength: "400mg",
    quantity: 3,
    unit: "viên",
    minStockAlert: 5,
    expiryDate: "2027-02-10",
    storageLocation: "Ngăn 3 - Thuốc kê đơn",
    usageInstructions: "Uống sau ăn no. Tránh dùng nếu có tiền sử loét dạ dày hoặc dị ứng NSAID.",
  },
  {
    id: "med-aspirin",
    name: "Aspirin 81mg",
    genericName: "Acetylsalicylic acid",
    category: "Tim mạch - Chống kết tập tiểu cầu",
    strength: "81mg",
    quantity: 20,
    unit: "viên",
    minStockAlert: 6,
    expiryDate: "2027-05-01",
    storageLocation: "Ngăn 3 - Thuốc kê đơn",
    usageInstructions: "Chỉ dùng khi có chỉ định bác sĩ tim mạch; tránh người dị ứng Aspirin.",
  },
];

export const INITIAL_DDI_ALERTS: DdiAlert[] = [
  {
    id: "ddi-1",
    drugA: "Aspirin 81mg",
    drugB: "Ibuprofen 400mg",
    severity: "Nghiêm trọng",
    confidencePercent: 94,
    mechanism:
      "Ibuprofen cạnh tranh gắn COX-1, làm giảm tác dụng bảo vệ tim mạch của Aspirin liều thấp và tăng nguy cơ xuất huyết tiêu hóa.",
    recommendation:
      "Không phối hợp tự ý; cân nhắc Paracetamol thay thế hoặc hỏi ý kiến bác sĩ.",
    affectedMembers: ["Ông Nguyễn Văn Minh", "Nguyễn Đức Thành"],
  },
  {
    id: "ddi-2",
    drugA: "Amlodipine 5mg",
    drugB: "Ibuprofen 400mg",
    severity: "Trung bình",
    confidencePercent: 78,
    mechanism:
      "NSAIDs giữ muối và nước, có thể làm giảm hiệu quả hạ huyết áp của Amlodipine.",
    recommendation:
      "Theo dõi chỉ số huyết áp thường xuyên nếu dùng ngắn ngày; ưu tiên thuốc giảm đau không phải NSAID.",
    affectedMembers: ["Ông Nguyễn Văn Minh"],
  },
  {
    id: "ddi-3",
    drugA: "Metformin 850mg",
    drugB: "Aspirin 81mg",
    severity: "Nhẹ",
    confidencePercent: 42,
    mechanism:
      "Salicylate có thể làm tăng nhẹ tác dụng hạ đường huyết khi dùng liều cao.",
    recommendation:
      "Theo dõi đường huyết định kỳ và báo cho bác sĩ khi điều chỉnh liều.",
    affectedMembers: ["Ông Nguyễn Văn Minh"],
  },
];
