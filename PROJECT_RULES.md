# QUY TẮC PHÁT TRIỂN DỰ ÁN — PHIÊN BẢN V3 (FULL HYBRID AI: 4 ML MODELS + RAG)
## 1. Đề tài & Mục tiêu cốt lõi
- Tên đề tài: Xây dựng hệ thống quản lý tủ thuốc gia đình và theo dõi lịch dùng thuốc, tích hợp trợ lý AI (RAG) tra cứu thông tin và hướng dẫn sử dụng dược phẩm.
- Định hướng: Kiến trúc Full Hybrid AI (80% AI — 20% Web nền tối giản), kết hợp 4 mô hình Machine Learning thực thụ (trong `ml_service/`) với Trợ lý Hybrid RAG & Gemini Vision (trong `src/`).
- Vai trò của bạn: Senior AI/ML & Full-stack Engineer viết code sạch, rõ ràng, luôn giải thích ngắn gọn bằng tiếng Việt dễ hiểu.
## 2. Công nghệ cố định (2 tầng rõ ràng)
- Tầng Web & RAG (`src/`): Next.js (App Router), TypeScript, Tailwind CSS, Shadcn/UI, Lucide React, Supabase (`pgvector` + `tsvector`), Google Gemini API (`gemini-2.5-flash`, `text-embedding-004`).
- Tầng Machine Learning (`ml_service/`): Python 3.10+, FastAPI, Uvicorn, Pandas, Scikit-learn, XGBoost, LightGBM, Matplotlib/Seaborn, Joblib.
- Giao tiếp: Next.js gọi FastAPI thông qua biến môi trường `ML_API_URL` (mặc định `http://localhost:8000`) qua Next.js API Route Proxy.
## 3. Phạm vi 4 Mô hình ML bắt buộc trong `ml_service/`
1. `adherence_model.joblib`: Dự đoán hành vi không tuân thủ (so sánh Logistic Regression vs Random Forest vs XGBoost).
2. `missed_dose_model.joblib`: Dự báo xác suất (%) quên cữ uống kế tiếp theo chuỗi thời gian (LightGBM/XGBoost).
3. `behavior_cluster.joblib`: Phân cụm 4 nhóm hành vi tuân thủ (K-Means + Elbow + PCA).
4. `ddi_model.joblib`: Dự đoán mức độ tương tác cặp thuốc DDI (Không/Nhẹ/Trung bình/Nghiêm trọng).
* Yêu cầu báo cáo: Mọi script huấn luyện phải xuất file `metrics_summary.json` và vẽ biểu đồ đánh giá (PNG 300 DPI) lưu vào `ml_service/charts/`.
## 4. Phạm vi Giao diện Web (4 màn hình AI-First) & An toàn Y khoa
- `/` : Trợ lý AI Dược phẩm (Trang chủ mặc định, chọn thành viên, Streaming, kết hợp cảnh báo từ ML + Hybrid RAG + Trích dẫn nguồn).
- `/medicines` : Tủ thuốc thông minh (Quét ảnh vỏ/toa thuốc bằng Gemini Vision + Kiểm tra chéo tương tác DDI bằng ML #4 + Cảnh báo HSD).
- `/family` : Hồ sơ gia đình (Dị ứng, bệnh nền, Nhóm hành vi ML #3) & Lịch uống thuốc (hiện % Nguy cơ quên cữ tới ML #2, bấm Đã uống tự trừ kho).
- `/knowledge` : Kho tri thức RAG & Bảng chỉ số AI (Danh sách thuốc đã nạp, test tìm kiếm Hybrid Search và hiển thị kết quả Benchmark 4 mô hình ML).
- Nguyên tắc an toàn: Trợ lý RAG chỉ trả lời dựa trên tài liệu truy xuất (`drug_documents`), ưu tiên in khối cảnh báo đỏ khi có dị ứng/bệnh nền/tương tác DDI, và luôn đính kèm dòng miễn trừ trách nhiệm y tế.
## 5. Kỷ luật viết code
- Mỗi file component/page Next.js giữ gọn dưới 200 dòng, giao diện 100% tiếng Việt có dấu.
- Tuyệt đối không di chuyển các file gốc Next.js (`.env.local`, `package.json`, `supabase/`).
- Chỉ làm đúng phạm vi từng prompt; luôn chạy kiểm tra không có lỗi Build/Python trước khi báo hoàn thành.
