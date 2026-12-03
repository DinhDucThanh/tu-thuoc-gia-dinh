import type {
  ChatMessage,
  DrugDocumentItem,
  MlModelBenchmark,
} from "@/types/medical";

export const MEDICAL_DISCLAIMER =
  "Lưu ý quan trọng: Thông tin từ Dược sĩ AI chỉ giúp gia đình tham khảo an toàn, không thay thế khám bệnh hoặc đơn thuốc trực tiếp của bác sĩ.";

export const SUGGESTED_QUESTIONS: string[] = [
  "Ông Minh bị đau răng, có uống được Augmentin hay Ibuprofen trong tủ không?",
  "Bé An nặng 21 kg bị sốt 38.8 độ thì pha Hapacol 250mg thế nào?",
  "Thuốc huyết áp Amlodipine uống chung với thuốc giảm đau Ibuprofen có sao không?",
  "Nếu Ông Minh lỡ quên cữ thuốc tiểu đường Metformin buổi tối thì phải làm sao?",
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
      title: "CẢNH BÁO ĐỎ: KHÔNG ĐƯỢC DÙNG 2 THUỐC NÀY CHO ÔNG MINH",
      detail:
        "1) Ông Minh bị dị ứng Penicillin nên TUYỆT ĐỐI KHÔNG uống Augmentin 625mg. 2) Ông có bệnh đau dạ dày và đang uống thuốc huyết áp Amlodipine 5mg nên Ibuprofen 400mg dễ gây đau/chảy máu dạ dày và làm huyết áp khó ổn định.",
    },
    content:
      "Gia đình KHÔNG nên cho Ông Minh uống Augmentin 625mg hoặc Ibuprofen 400mg. Để hạ sốt hoặc giảm đau răng tạm thời trước khi đi khám nha khoa, ông có thể cân nhắc dùng Paracetamol đơn chất (nếu gan bình thường), uống 1 viên 500mg sau ăn và các lần cách nhau ít nhất 6 tiếng.",
    citations: [
      {
        id: "cit-1",
        title: "Hướng dẫn sử dụng Augmentin 625mg & dị ứng Penicillin",
        source: "Dược thư Quốc gia Việt Nam",
        hybridScore: 0.94,
        excerpt:
          "Không dùng cho người từng bị dị ứng với kháng sinh nhóm Penicillin.",
      },
      {
        id: "cit-2",
        title: "Lưu ý khi dùng Ibuprofen cho người đau dạ dày & cao huyết áp",
        source: "Cẩm nang an toàn dùng thuốc tại nhà",
        hybridScore: 0.89,
        excerpt:
          "Có thể gây kích ứng dạ dày và làm giảm tác dụng của thuốc ổn định huyết áp.",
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
      "Liều trẻ em khuyến nghị 10–15 mg/kg mỗi lần, cách nhau 4–6 tiếng; không quá 4 lần/ngày. Người lớn uống 1 viên 500mg khi đau hoặc sốt.",
    keywords: ["paracetamol", "hapacol", "panadol", "sốt", "21 kg", "bé an", "đau răng"],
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
      "Tuyệt đối tránh dùng cho người dị ứng Penicillin. Uống đầu bữa ăn theo đúng đơn kê của bác sĩ.",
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
      "Không tự ý uống chung với Aspirin hoặc thuốc huyết áp Amlodipine vì tăng nguy cơ đau dạ dày và giảm hiệu quả hạ huyết áp.",
    keywords: ["ibuprofen", "aspirin", "amlodipine", "ddi", "tương tác", "dạ dày", "huyết áp"],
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
      "Nếu mới quên trong vòng 2 tiếng thì uống bù ngay cùng chút thức ăn; nếu gần tới giờ uống cữ tiếp theo thì bỏ qua liều quên, tuyệt đối không uống gấp đôi.",
    keywords: ["metformin", "quên", "tiểu đường", "đái tháo đường", "đường huyết", "uống bù"],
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
      "Uống 1 viên vào giờ cố định mỗi sáng. Tránh tự ý dùng chung thuốc giảm đau chống viêm (như Ibuprofen) để không ảnh hưởng huyết áp.",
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
      "Thuốc phát huy tác dụng tốt nhất khi nuốt nguyên viên trước bữa ăn 30 phút, không nhai hoặc bẻ viên thuốc.",
    keywords: ["omeprazole", "dạ dày", "trào ngược", "trước ăn", "ợ chua"],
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
      "Không dùng cho người dị ứng Aspirin hoặc đang loét dạ dày. Tránh dùng cùng lúc với Ibuprofen.",
    keywords: ["aspirin", "tim mạch", "dị ứng", "dạ dày", "ibuprofen"],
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
