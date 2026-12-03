import type {
  ChatMessage,
  DrugDocumentItem,
  MlModelBenchmark,
} from "@/types/medical";

export const MEDICAL_DISCLAIMER =
  "Miễn trừ trách nhiệm y tế: Nội dung được tổng hợp từ tài liệu dược lý nội bộ (drug_documents) và mô hình hỗ trợ quyết định, chỉ mang tính tham khảo và không thay thế chẩn đoán hoặc chỉ định trực tiếp của bác sĩ/dược sĩ.";

export const SUGGESTED_QUESTIONS: string[] = [
  "Ông Minh bị đau răng, có dùng được Augmentin 625mg hoặc Ibuprofen trong tủ không?",
  "Bé An 6 tuổi (21 kg) sốt 38.8°C thì dùng Hapacol 250mg liều thế nào?",
  "Uống Amlodipine 5mg cùng Ibuprofen có tương tác DDI không?",
  "Nếu Ông Minh quên cữ Metformin 850mg buổi tối thì xử trí ra sao?",
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "msg-1",
    role: "user",
    content:
      "Ông Minh đang hơi sốt và đau răng, trong tủ có Augmentin 625mg và Ibuprofen 400mg, ông có uống được không?",
    timestampLabel: "09:12",
    memberName: "Ông Nguyễn Văn Minh",
  },
  {
    id: "msg-2",
    role: "assistant",
    timestampLabel: "09:12",
    memberName: "Ông Nguyễn Văn Minh",
    safetyAlert: {
      level: "danger",
      title: "CẢNH BÁO AN TOÀN ĐỎ: Chống chỉ định dị ứng & Tương tác thuốc (ML #4)",
      detail:
        "1) Ông Nguyễn Văn Minh có tiền sử dị ứng Penicillin — KHÔNG được dùng Augmentin 625mg (chứa Amoxicillin nhóm Beta-lactam). 2) Ông có bệnh nền Viêm loét dạ dày & Tăng huyết áp (đang dùng Amlodipine 5mg) — Ibuprofen 400mg gây tương tác DDI mức Trung bình (78%) và làm tăng nguy cơ xuất huyết tiêu hóa.",
    },
    mlInsights: [
      "ML #4 DDI: Amlodipine × Ibuprofen — Trung bình (78%)",
      "ML #1 Tuân thủ: Hồ sơ có tiền sử nhạy cảm cao",
      "RAG Hybrid: 2 tài liệu khớp cao trong drug_documents",
    ],
    content:
      "Dựa trên tài liệu dược lý đã nạp trong `drug_documents`, KHÔNG khuyến nghị ông dùng cả Augmentin 625mg và Ibuprofen 400mg. Với triệu chứng đau/sốt nhẹ tạm thời, có thể cân nhắc Paracetamol đơn chất (liều tham khảo 500mg/lần, cách 6 giờ nếu chức năng gan bình thường) trong lúc chờ khám nha khoa và bác sĩ điều trị.",
    citations: [
      {
        id: "cit-1",
        title: "Chuyên luận Augmentin 625mg (Amoxicillin/Clavulanate)",
        source: "Dược thư Quốc gia Việt Nam · drug_documents",
        hybridScore: 0.94,
        excerpt:
          "Chống chỉ định tuyệt đối ở bệnh nhân có tiền sử quá mẫn với kháng sinh nhóm Penicillin hoặc Beta-lactam.",
      },
      {
        id: "cit-2",
        title: "Cảnh báo NSAIDs (Ibuprofen) trên bệnh nhân tim mạch & dạ dày",
        source: "Tài liệu Tương tác DDI nội bộ · drug_documents",
        hybridScore: 0.89,
        excerpt:
          "Ibuprofen làm giảm hiệu lực thuốc chẹn kênh canxi (Amlodipine) và tăng nguy cơ loét, xuất huyết tiêu hóa.",
      },
    ],
    disclaimer: MEDICAL_DISCLAIMER,
  },
];

export const SAMPLE_DRUG_DOCUMENTS: DrugDocumentItem[] = [
  {
    id: "doc-1",
    title: "Paracetamol (Hapacol / Panadol) — Liều dùng người lớn & nhi khoa",
    genericName: "Paracetamol",
    category: "Giảm đau - Hạ sốt",
    source: "Dược thư Quốc gia VN",
    chunksCount: 8,
    updatedAt: "01/12/2026",
    summary:
      "Liều nhi khoa khuyến nghị 10–15 mg/kg/lần mỗi 4–6 giờ; không quá 60 mg/kg/ngày. Người lớn tối đa 4g/ngày.",
    keywords: ["paracetamol", "hapacol", "panadol", "sốt", "nhi khoa", "21 kg", "bé an"],
    baseVectorScore: 0.92,
  },
  {
    id: "doc-2",
    title: "Augmentin 625mg — Phổ kháng khuẩn & Dị ứng chéo Beta-lactam",
    genericName: "Amoxicillin + Clavulanic acid",
    category: "Kháng sinh",
    source: "Hướng dẫn Kháng sinh Bộ Y tế",
    chunksCount: 11,
    updatedAt: "29/11/2026",
    summary:
      "Chống chỉ định nghiêm ngặt với người dị ứng Penicillin. Uống đầu bữa ăn để giảm rối loạn tiêu hóa.",
    keywords: ["augmentin", "amoxicillin", "penicillin", "dị ứng", "kháng sinh"],
    baseVectorScore: 0.95,
  },
  {
    id: "doc-3",
    title: "Ibuprofen 400mg — Nguy cơ DDI với Aspirin & Amlodipine",
    genericName: "Ibuprofen",
    category: "NSAID",
    source: "Kho dữ liệu DDI DrugBank",
    chunksCount: 9,
    updatedAt: "30/11/2026",
    summary:
      "Cạnh tranh vị trí gắn COX-1 với Aspirin liều thấp, làm giảm hiệu lực Amlodipine và gây kích ứng loét dạ dày.",
    keywords: ["ibuprofen", "aspirin", "amlodipine", "ddi", "tương tác", "dạ dày"],
    baseVectorScore: 0.91,
  },
  {
    id: "doc-4",
    title: "Metformin 850mg — Xử trí quên liều & uống cùng bữa ăn",
    genericName: "Metformin",
    category: "Đái tháo đường",
    source: "Dược thư Quốc gia VN",
    chunksCount: 7,
    updatedAt: "28/11/2026",
    summary:
      "Nếu quên cữ uống trong vòng 2 giờ có thể uống bù ngay cùng thức ăn; nếu gần cữ kế tiếp thì bỏ qua liều quên, không gấp đôi.",
    keywords: ["metformin", "quên cữ", "đái tháo đường", "đường huyết", "uống bù"],
    baseVectorScore: 0.88,
  },
  {
    id: "doc-5",
    title: "Amlodipine 5mg — Kiểm soát huyết áp & Tương tác NSAID",
    genericName: "Amlodipine",
    category: "Tim mạch",
    source: "Hướng dẫn Tăng huyết áp ESC/VNHA",
    chunksCount: 6,
    updatedAt: "25/11/2026",
    summary:
      "Dùng 1 lần/ngày vào giờ cố định buổi sáng. Thận trọng khi phối hợp NSAIDs do nguy cơ giữ natri và tăng huyết áp.",
    keywords: ["amlodipine", "huyết áp", "ibuprofen", "tim mạch"],
    baseVectorScore: 0.87,
  },
  {
    id: "doc-6",
    title: "Omeprazole 20mg — Thời điểm uống trước bữa ăn 30 phút",
    genericName: "Omeprazole",
    category: "Tiêu hóa - GERD",
    source: "Tờ hướng dẫn sử dụng chuẩn",
    chunksCount: 5,
    updatedAt: "24/11/2026",
    summary:
      "Ức chế bơm proton hiệu quả nhất khi uống trước ăn 30–60 phút; nuốt nguyên viên bao tan trong ruột.",
    keywords: ["omeprazole", "gerd", "dạ dày", "trào ngược", "trước ăn"],
    baseVectorScore: 0.84,
  },
  {
    id: "doc-7",
    title: "Aspirin 81mg — Phòng ngừa huyết khối & Cảnh báo xuất huyết",
    genericName: "Aspirin",
    category: "Tim mạch",
    source: "Dược thư Quốc gia VN",
    chunksCount: 8,
    updatedAt: "27/11/2026",
    summary:
      "Chống chỉ định người dị ứng Salicylate/Aspirin hoặc loét dạ dày tiến triển. Nguy cơ tương tác cao với Ibuprofen.",
    keywords: ["aspirin", "tiểu cầu", "ddi", "dị ứng", "xuất huyết"],
    baseVectorScore: 0.90,
  },
];

export const ML_MODEL_BENCHMARKS: MlModelBenchmark[] = [
  {
    id: "ml-1",
    modelFile: "adherence_model.joblib",
    displayName: "ML #1 · Dự đoán không tuân thủ",
    algorithm: "XGBoost Classifier (vs Logistic / Random Forest)",
    primaryMetricLabel: "ROC-AUC",
    primaryMetricValue: 91.4,
    primaryMetricDisplay: "0.914",
    secondaryMetrics: [
      { label: "F1-Score", value: "0.876" },
      { label: "Độ chính xác", value: "89.2%" },
    ],
    chartPath: "ml_service/charts/adherence_comparison.png",
    summary: "Phát hiện sớm hồ sơ có nguy cơ bỏ liều dài hạn từ lịch sử dùng thuốc.",
  },
  {
    id: "ml-2",
    modelFile: "missed_dose_model.joblib",
    displayName: "ML #2 · Dự báo % quên cữ kế tiếp",
    algorithm: "LightGBM Time-Series Regressor/Classifier",
    primaryMetricLabel: "PR-AUC",
    primaryMetricValue: 88.9,
    primaryMetricDisplay: "0.889",
    secondaryMetrics: [
      { label: "Brier Score", value: "0.092" },
      { label: "Độ nhạy Recall", value: "86.5%" },
    ],
    chartPath: "ml_service/charts/missed_dose_timeseries.png",
    summary: "Tính xác suất (%) quên liều theo khung giờ, chuỗi trễ liều và ngày trong tuần.",
  },
  {
    id: "ml-3",
    modelFile: "behavior_cluster.joblib",
    displayName: "ML #3 · Phân cụm 4 nhóm hành vi",
    algorithm: "K-Means (k=4, Elbow + PCA 2D)",
    primaryMetricLabel: "Silhouette",
    primaryMetricValue: 68.0,
    primaryMetricDisplay: "0.68",
    secondaryMetrics: [
      { label: "Số cụm", value: "4 nhóm" },
      { label: "Phương sai PCA", value: "84.3%" },
    ],
    chartPath: "ml_service/charts/behavior_clusters_pca.png",
    summary: "Phân nhóm: Ổn định, Quên cữ tối, Lệch giờ cuối tuần, Phụ thuộc người nhắc.",
  },
  {
    id: "ml-4",
    modelFile: "ddi_model.joblib",
    displayName: "ML #4 · Phân loại tương tác cặp thuốc DDI",
    algorithm: "XGBoost Multi-Class (4 mức độ)",
    primaryMetricLabel: "Macro-F1",
    primaryMetricValue: 92.8,
    primaryMetricDisplay: "0.928",
    secondaryMetrics: [
      { label: "4 lớp", value: "Không/Nhẹ/TB/Nặng" },
      { label: "Precision Nặng", value: "95.1%" },
    ],
    chartPath: "ml_service/charts/ddi_confusion_matrix.png",
    summary: "Sàng lọc cặp hoạt chất xung đột trong tủ thuốc theo mức độ lâm sàng.",
  },
];
