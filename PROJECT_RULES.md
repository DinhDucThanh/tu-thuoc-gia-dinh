# QUY TẮC PHÁT TRIỂN DỰ ÁN — PHIÊN BẢN V3 (TỰ CHỦ 100%: 4 ML MODELS + HYBRID RAG + LOCAL OCR)
## 1. Đề tài & Mục tiêu cốt lõi
- Tên đề tài gốc: Xây dựng hệ thống quản lý tủ thuốc gia đình và theo dõi lịch dùng thuốc, tích hợp trợ lý AI (RAG) tra cứu thông tin và hướng dẫn sử dụng dược phẩm.
- Định hướng: Kiến trúc Full Hybrid AI **hoàn toàn tự chủ (không dùng API key AI bên ngoài)**, kết hợp 4 mô hình Machine Learning (`ml_service/`) với Hybrid RAG tự chủ (`pgvector` 768d + `tsvector` + RRF), RapidOCR cục bộ và Local LLM Ollama (dự phòng Extractive RAG).
- Vai trò của bạn: Senior AI/ML & Full-stack Engineer viết code sạch, rõ ràng, bám sát đúng 3 vế đề tài gốc, luôn giải thích ngắn gọn bằng tiếng Việt dễ hiểu.
## 2. Công nghệ cố định (2 tầng rõ ràng)
- Tầng Web & RAG (`src/`): Next.js (App Router), TypeScript, Tailwind CSS, Shadcn/UI, Lucide React, Supabase (`pgvector` + `tsvector`), Local LLM Ollama (`qwen2.5:3b` / `qwen2.5:7b` với dự phòng Extractive Hybrid RAG).
- Tầng Machine Learning & Local AI (`ml_service/`): Python 3.10+, FastAPI, Uvicorn, Pandas, Scikit-learn, XGBoost, LightGBM, FastEmbed (`paraphrase-multilingual-MiniLM-L12-v2` chuẩn hóa 768d), RapidOCR (`rapidocr-onnxruntime`), Matplotlib/Seaborn, Joblib.
- Giao tiếp: Next.js gọi FastAPI thông qua biến môi trường `ML_API_URL` (mặc định `http://127.0.0.1:8000`) qua Next.js API Route Proxy.
## 3. Phạm vi 4 Mô hình ML bắt buộc trong `ml_service/`
1. `adherence_model.joblib`: Dự đoán hành vi không tuân thủ (Logistic Regression vs Random Forest vs XGBoost).
2. `missed_dose_model.joblib`: Dự báo xác suất (%) quên cữ uống kế tiếp theo chuỗi thời gian (LightGBM vs XGBoost vs MLP + Isotonic Calibration).
3. `behavior_cluster.joblib`: Phân cụm 4 nhóm hành vi tuân thủ (K-Means + Elbow + Silhouette + PCA).
4. `ddi_model.joblib`: Dự đoán mức độ tương tác cặp thuốc DDI 4 mức (Random Forest vs XGBoost vs MLP).
* Yêu cầu báo cáo: Mọi script huấn luyện phải xuất file `metrics_summary.json` và vẽ biểu đồ đánh giá (PNG 300 DPI) lưu vào `ml_service/charts/`.
## 4. Phạm vi Giao diện Web & An toàn Y khoa (Bám sát 3 vế đề tài)
- `/` : Theo dõi lịch dùng thuốc hôm nay (% Nguy cơ quên cữ tới ML #2, bấm Đã uống tự trừ kho, ghi `intake_logs`).
- `/medicines` : Quản lý tủ thuốc gia đình (Quét ảnh vỏ/toa thuốc bằng RapidOCR + Kiểm tra chéo tương tác DDI & trùng hoạt chất bằng ML #4 + Cảnh báo HSD).
- `/family` : Hồ sơ thành viên (Dị ứng, bệnh nền, Nhóm hành vi ML #3, Nguy cơ không tuân thủ ML #1) & Trợ lý AI Dược phẩm (Hybrid RAG + Safety Guardrail + Trích dẫn nguồn).
- `/knowledge` : Kho tri thức RAG & Bảng chỉ số AI (Test Hybrid Search `pgvector` + `tsvector` + RRF và hiển thị Benchmark 4 mô hình ML thật).
- Nguyên tắc an toàn: Trợ lý RAG chỉ trả lời dựa trên tài liệu truy xuất (`drug_documents` / `data/drugs/`), ưu tiên in khối cảnh báo đỏ khi có dị ứng/bệnh nền/tương tác DDI, và luôn đính kèm dòng miễn trừ trách nhiệm y tế.
## 5. Kỷ luật viết code
- Mỗi file component/page Next.js giữ gọn dưới 200 dòng, giao diện 100% tiếng Việt có dấu.
- Tuyệt đối không di chuyển các file gốc Next.js (`.env.local`, `package.json`, `supabase/`).
- Chỉ làm đúng phạm vi từng giai đoạn; luôn chạy kiểm tra không có lỗi Build/Python trước khi báo hoàn thành.
