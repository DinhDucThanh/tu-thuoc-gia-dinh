import type { DdiAlert, Medicine } from "@/types/medical";

/** Mốc ngày tham chiếu cố định giúp render ổn định với Next.js Cache Components. */
export const REFERENCE_DATE_ISO = "2026-12-03";

/** Tính số ngày còn lại đến hạn sử dụng theo ngày chuẩn YYYY-MM-DD. */
export function getDaysUntilExpiry(
  expiryDate: string,
  referenceIso: string = REFERENCE_DATE_ISO,
): number {
  if (!expiryDate) return 999;
  const [refY, refM, refD] = referenceIso.split("-").map(Number);
  const [expY, expM, expD] = expiryDate.split("-").map(Number);
  if (!refY || !refM || !refD || !expY || !expM || !expD) return 999;
  const refUtc = Date.UTC(refY, refM - 1, refD);
  const expUtc = Date.UTC(expY, expM - 1, expD);
  return Math.round((expUtc - refUtc) / (1000 * 60 * 60 * 24));
}

/** Định dạng ngày YYYY-MM-DD sang DD/MM/YYYY dễ đọc cho người lớn tuổi. */
export function formatDateVN(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const INITIAL_MEDICINES: Medicine[] = [
  {
    id: "med-hapacol",
    name: "Hapacol 250mg (gói)",
    genericName: "Paracetamol",
    mainPurpose: "Hạ sốt, giảm đau cho trẻ em",
    category: "Hạ sốt - Giảm đau",
    strength: "250mg",
    quantity: 4,
    unit: "gói",
    minStockAlert: 5,
    expiryDate: "2026-12-10",
    storageLocation: "Ngăn 1 - Thuốc cho bé",
    usageInstructions: "Pha với nước ấm, uống cách nhau ít nhất 4–6 tiếng khi sốt từ 38.5 độ.",
  },
  {
    id: "med-augmentin",
    name: "Augmentin 625mg",
    genericName: "Amoxicillin + Clavulanic acid",
    mainPurpose: "Kháng sinh điều trị nhiễm khuẩn (cần đơn bác sĩ)",
    category: "Kháng sinh",
    strength: "500mg/125mg",
    quantity: 6,
    unit: "viên",
    minStockAlert: 4,
    expiryDate: "2026-12-15",
    storageLocation: "Ngăn 3 - Thuốc kê đơn",
    usageInstructions: "Uống đầu bữa ăn theo đơn. Người dị ứng Penicillin không được dùng.",
  },
  {
    id: "med-panadol",
    name: "Panadol Extra 500mg",
    genericName: "Paracetamol + Caffeine",
    mainPurpose: "Giảm đau đầu, đau nhức và hạ sốt người lớn",
    category: "Giảm đau - Hạ sốt",
    strength: "500mg/65mg",
    quantity: 12,
    unit: "viên",
    minStockAlert: 6,
    expiryDate: "2026-12-27",
    storageLocation: "Ngăn 2 - Giảm đau chung",
    usageInstructions: "Uống 1 viên sau ăn khi đau hoặc sốt, không uống quá 8 viên mỗi ngày.",
  },
  {
    id: "med-amlodipine",
    name: "Amlodipine 5mg",
    genericName: "Amlodipine",
    mainPurpose: "Ổn định huyết áp hằng ngày cho Ông Minh",
    category: "Tim mạch - Huyết áp",
    strength: "5mg",
    quantity: 24,
    unit: "viên",
    minStockAlert: 7,
    expiryDate: "2027-06-15",
    storageLocation: "Hộp thuốc Ông Minh",
    usageInstructions: "Uống 1 viên vào buổi sáng sau ăn mỗi ngày.",
  },
  {
    id: "med-metformin",
    name: "Metformin 850mg",
    genericName: "Metformin",
    mainPurpose: "Kiểm soát đường huyết cho người tiểu đường",
    category: "Tiểu đường",
    strength: "850mg",
    quantity: 18,
    unit: "viên",
    minStockAlert: 8,
    expiryDate: "2027-04-20",
    storageLocation: "Hộp thuốc Ông Minh",
    usageInstructions: "Uống trong bữa ăn hoặc ngay sau ăn để êm dạ dày.",
  },
  {
    id: "med-atorvastatin",
    name: "Atorvastatin 20mg",
    genericName: "Atorvastatin",
    mainPurpose: "Giảm mỡ máu buổi tối cho Bà Lan",
    category: "Mỡ máu - Tim mạch",
    strength: "20mg",
    quantity: 20,
    unit: "viên",
    minStockAlert: 6,
    expiryDate: "2027-08-15",
    storageLocation: "Hộp thuốc Bà Lan",
    usageInstructions: "Uống 1 viên sau bữa tối hằng ngày.",
  },
  {
    id: "med-omeprazole",
    name: "Omeprazole 20mg",
    genericName: "Omeprazole",
    mainPurpose: "Giảm ợ chua, bảo vệ niêm mạc dạ dày",
    category: "Dạ dày - Tiêu hóa",
    strength: "20mg",
    quantity: 15,
    unit: "viên",
    minStockAlert: 5,
    expiryDate: "2027-05-18",
    storageLocation: "Ngăn 2 - Dạ dày",
    usageInstructions: "Nuốt nguyên viên trước bữa ăn 30 phút.",
  },
  {
    id: "med-ibuprofen",
    name: "Ibuprofen 400mg",
    genericName: "Ibuprofen",
    mainPurpose: "Giảm đau, sưng khớp và hạ sốt (tránh người đau dạ dày)",
    category: "Giảm đau - Kháng viêm",
    strength: "400mg",
    quantity: 3,
    unit: "viên",
    minStockAlert: 5,
    expiryDate: "2027-02-10",
    storageLocation: "Ngăn 3 - Thuốc kê đơn",
    usageInstructions: "Uống sau ăn no. Tránh dùng nếu bị đau dạ dày hoặc dị ứng thuốc giảm đau.",
  },
  {
    id: "med-aspirin",
    name: "Aspirin 81mg",
    genericName: "Aspirin",
    mainPurpose: "Hỗ trợ phòng ngừa cục máu đông theo đơn bác sĩ",
    category: "Tim mạch",
    strength: "81mg",
    quantity: 20,
    unit: "viên",
    minStockAlert: 6,
    expiryDate: "2027-05-01",
    storageLocation: "Ngăn 3 - Thuốc kê đơn",
    usageInstructions: "Chỉ uống theo đơn bác sĩ tim mạch; tránh người dị ứng Aspirin.",
  },
  {
    id: "med-prospan",
    name: "Siro ho thảo dược Prospan",
    genericName: "Cao lá thường xuân",
    mainPurpose: "Giảm ho, long đờm dịu nhẹ cho trẻ em và người lớn",
    category: "Hô hấp - Giảm ho",
    strength: "100ml",
    quantity: 120,
    unit: "ml",
    minStockAlert: 30,
    expiryDate: "2027-07-20",
    storageLocation: "Ngăn 1 - Thuốc cho bé",
    usageInstructions: "Lắc nhẹ trước khi dùng, đong đúng vạch cốc theo độ tuổi.",
  },
];

export const INITIAL_DDI_ALERTS: DdiAlert[] = [
  {
    id: "ddi-1",
    drugA: "Aspirin 81mg",
    drugB: "Ibuprofen 400mg",
    severity: "Nghiêm trọng",
    confidencePercent: 94,
    plainWarning:
      "Không tự ý uống chung Aspirin 81mg và Ibuprofen 400mg vì dễ gây xót, chảy máu dạ dày và làm mất tác dụng bảo vệ tim của Aspirin.",
    mechanism:
      "Ibuprofen cạnh tranh gắn COX-1, làm giảm hiệu lực Aspirin liều thấp và tăng nguy cơ xuất huyết tiêu hóa.",
    recommendation:
      "Không uống cùng lúc; nếu cần giảm đau hãy hỏi bác sĩ về việc dùng Paracetamol thay thế.",
    affectedMembers: ["Ông Minh", "Bố Thành"],
  },
  {
    id: "ddi-2",
    drugA: "Amlodipine 5mg",
    drugB: "Ibuprofen 400mg",
    severity: "Trung bình",
    confidencePercent: 78,
    plainWarning:
      "Uống Ibuprofen 400mg chung với thuốc huyết áp Amlodipine 5mg có thể làm thuốc huyết áp kém hiệu quả hơn.",
    mechanism:
      "Thuốc giảm đau chống viêm giữ muối nước, làm giảm tác dụng hạ áp của Amlodipine.",
    recommendation:
      "Nên đo huyết áp thường xuyên và ưu tiên thuốc giảm đau an toàn hơn theo tư vấn bác sĩ.",
    affectedMembers: ["Ông Minh"],
  },
  {
    id: "ddi-3",
    drugA: "Metformin 850mg",
    drugB: "Aspirin 81mg",
    severity: "Nhẹ",
    confidencePercent: 42,
    plainWarning:
      "Dùng Metformin 850mg cùng Aspirin liều cao có thể làm đường huyết hạ thêm nhẹ.",
    mechanism:
      "Salicylate có thể làm tăng nhẹ tác dụng hạ đường huyết khi dùng liều cao.",
    recommendation:
      "Theo dõi đường huyết đều đặn và báo bác sĩ khi đổi đơn thuốc.",
    affectedMembers: ["Ông Minh"],
  },
];
