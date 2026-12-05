# Tủ Thuốc Gia Đình — Trợ lý Dược sĩ AI & Quản lý Thuốc An toàn

**Tủ Thuốc Gia Đình** là ứng dụng web hỗ trợ quản lý thuốc hằng ngày, theo dõi tuân thủ dùng thuốc, sàng lọc tương tác/trùng hoạt chất và hỏi đáp Dược sĩ AI cho gia đình Việt Nam — tối ưu khả năng đọc cho người cao tuổi (giao diện tiếng Việt rõ nét, loại bỏ thuật ngữ kỹ thuật trên màn hình người bệnh) và tự chủ AI cục bộ hoàn toàn (không phụ thuộc API key bên ngoài).

---

## 1. Kiến trúc hệ thống

```mermaid
flowchart LR
  User["Người dùng / Gia đình"] --> NextWeb["Next.js 16.5 Web & API"]
  NextWeb --> Supa["Supabase PostgreSQL (Auth + RLS + pgvector 768d + tsvector)"]
  NextWeb --> FastAPI["FastAPI AI/ML Service (:8000)"]
  NextWeb --> Ollama["Ollama Local LLM (:11434 · tu-thuoc-pharmacist)"]
  FastAPI --> ML4["ML #1-#4 (XGBoost / K-Means)"]
  FastAPI --> Catalog["Chuẩn hóa 7.875 thuốc DAV VN + 150 OTC/Dược liệu"]
  FastAPI --> EmbedOCR["MiniLM-768d Embedding + RapidOCR"]
```

- **Web App & API**: Next.js `16.5.0` (App Router, `cacheComponents`, TypeScript, Tailwind CSS v4).
- **Cơ sở dữ liệu & Kho vector**: Supabase PostgreSQL (`pgvector` 768 chiều + `tsvector` GIN + Row Level Security + Auth).
- **Tầng AI/ML (`ml_service/`)**: FastAPI phục vụ 4 mô hình ML truyền thống (`XGBoost`, `K-Means`), bộ chuẩn hóa `7.875` thuốc Cục Quản lý Dược Việt Nam (DAV) + `150` thuốc OTC/dược liệu phổ biến, mô hình nhúng `paraphrase-multilingual-MiniLM-L12-v2` (768d), và `RapidOCR` đọc ảnh vỏ hộp/đơn thuốc.
- **Mô hình ngôn ngữ Dược sĩ (LLM)**: `tu-thuoc-pharmacist` (fine-tune bằng QLoRA từ `Qwen/Qwen2.5-3B-Instruct`, xuất `GGUF Q8_0` chạy qua Ollama cục bộ), tự động dự phòng sang `qwen2.5:3b` hoặc `Extractive Hybrid RAG` khi không có GPU/Ollama.

---

## 2. Tổng hợp 6 trụ cột AI / Machine Learning & Nguồn dữ liệu

| Trụ cột | Bài toán & Thuật toán | Nguồn dữ liệu huấn luyện / đối chiếu | Kết quả đánh giá (Verified) |
| :--- | :--- | :--- | :--- |
| **ML #1** | Dự đoán nguy cơ không tuân thủ dài hạn (`XGBoost`, 5-Fold Stratified CV + 20% Holdout) | **UCI Diabetes 130-US Hospitals (1999–2008)** (`69.987` bệnh nhân duy nhất: `55.989` train / `13.998` test) | `ROC-AUC = 0.6415`, `PR-AUC = 0.5442`, `F1 = 0.5502`, `Recall = 59.35%` |
| **ML #2** | Dự báo % quên cữ kế tiếp (`XGBoost + Isotonic Calibration`, Temporal Split) | Dữ liệu dọc 90 ngày (`360.000` bản ghi / `2.000` bệnh nhân: Ngày 1–56 Fit, 57–70 Calibrate, 71–90 Test) | `ROC-AUC = 0.8895`, `PR-AUC = 0.8121`, `Brier Score = 0.1192`, `F1 = 0.7325` |
| **ML #3** | Phân cụm 4 nhóm hành vi uống thuốc (`K-Means k=4`, StandardScaler + PCA 2D) | 30 ngày đầu của `2.000` bệnh nhân (4 nhóm: *Tuân thủ đều*, *Hay quên buổi trưa*, *Hay bỏ cữ cuối tuần*, *Nguy cơ bỏ liệu trình*) | `Silhouette = 0.3803`, phương sai giải thích PCA 2D = `80.49%` |
| **ML #4** | Sàng lọc tương tác cặp thuốc 4 mức & trùng hoạt chất (`XGBoost Multi-Class`, đặc trưng đối xứng) | **DDInter** (`130.422` cặp duy nhất) + `226` cặp Tây y–Dược liệu VN + negative sampling (`39.894` mẫu) | `Macro ROC-AUC = 0.9531`, `Macro-F1 = 0.7792`, **`Major Recall = 94.10%`**, `symmetry_check_max_diff = 0.0` |
| **ML #5** | **Hybrid RAG** (`pgvector` + `tsvector` + RRF + Stage-2 Reranker) + `RapidOCR` + chuẩn hóa thuốc VN | `134` tài liệu Dược thư VN (`804` chunks trên Supabase) + `7.875` thuốc DAV VN + `150` OTC/dược liệu + tài liệu OCR riêng theo hộ gia đình | **Hybrid**: `Hit@1 = 97.5%`, `Context Precision@3 = 100%`, `MRR@3 = 0.9875`, `Faithfulness Keyword = 90.2%` |
| **ML #6** | Fine-Tuning LLM Dược sĩ tiếng Việt (`Qwen/Qwen2.5-3B-Instruct` -> `tu-thuoc-pharmacist` QLoRA NF4) | `2.440` train / `250` val / `100` held-out test (`tmnam20/ViMedAQA`, `hungnm/vietnamese-medical-qa`, `134` Dược thư VN + mẫu từ chối an toàn) | `Test Loss: 0.7805 → 0.4506`, `Perplexity: 2.1826 → 1.5693`, `Token-F1: 59.64% → 69.18%`, `ROUGE-L: 53.31% → 65.08%`, **`Thuần tiếng Việt: 96.67% → 100.0%`** |

### Kết quả Benchmark RAG & Thế hệ câu trả lời (50 câu kiểm thử tiếng Việt)
Nguồn: [ml_service/reports/rag_benchmark_report.json](ml_service/reports/rag_benchmark_report.json)

| Chế độ truy hồi (40 câu tra cứu & an toàn) | Hit@1 | Context Precision@3 | MRR@3 | Faithfulness Keyword |
| :--- | :---: | :---: | :---: | :---: |
| **Keyword Only (`tsvector`)** | 67.5% | 87.5% | 0.7667 | 77.45% |
| **Vector Only (`pgvector` 768d)** | 87.5% | 95.0% | 0.9125 | 86.27% |
| **Hybrid (`pgvector` + `tsvector` + RRF + Reranker)** | **97.5%** | **100.0%** | **0.9875** | **90.20%** |

- **Safety Recall (bắt bẫy dị ứng / tương tác / chống chỉ định)**: `100% (10/10)`
- **Hallucination Rejection (từ chối câu hỏi ngoài phạm vi)**: `100% (10/10)`
- **Generation (`tu-thuoc-pharmacist`)**: `10/10` lượt dùng mô hình fine-tune (`0` fallback), `Answer Faithfulness = 87.5%`

---

## 3. Biểu đồ đánh giá khoa học (300 DPI)

| ML #1 · Tuân thủ dài hạn (UCI) | ML #2 · Dự báo quên cữ kế tiếp |
| :---: | :---: |
| ![ML #1 Adherence](ml_service/charts/ml1_adherence.png) | ![ML #2 Missed Dose](ml_service/charts/ml2_missed_dose.png) |

| ML #3 · Phân cụm 4 nhóm hành vi | ML #4 · Tương tác thuốc DDI 4 mức |
| :---: | :---: |
| ![ML #3 Clustering](ml_service/charts/ml3_clustering.png) | ![ML #4 DDI](ml_service/charts/ml4_ddi.png) |

| ML #5 · Benchmark Hybrid RAG (50 câu) | ML #6 · QLoRA Fine-Tuning LLM Dược sĩ |
| :---: | :---: |
| ![ML #5 RAG Benchmark](ml_service/charts/ml5_rag_benchmark.png) | ![ML #6 LLM QLoRA](ml_service/charts/ml6_llm_qlora.png) |

---

## 4. Các màn hình chính

- **`/` (Hôm nay)**: Lịch uống thuốc trong ngày theo từng thành viên gia đình, đánh dấu đã uống / bỏ qua cữ, nhắc giờ uống thuốc bằng âm thanh & thông báo trình duyệt, và tra cứu nhanh Dược sĩ.
- **`/medicines` (Tủ thuốc)**: Quản lý tồn kho, hạn sử dụng, cảnh báo trùng hoạt chất/kỵ thuốc, quét ảnh vỏ hộp/toa thuốc bằng RapidOCR và lưu hướng dẫn riêng vào kho tra cứu AI của gia đình.
- **`/family` (Dược sĩ & Hồ sơ gia đình)**: Quản lý hồ sơ dị ứng/bệnh nền từng thành viên, trò chuyện với Dược sĩ AI theo luồng SSE (nhớ ngữ cảnh 6 lượt), lưu lịch sử hội thoại, đính kèm trích dẫn Dược thư đối chiếu.
- **`/print-summary` (Phiếu khám A4)**: Xuất/in bảng tóm tắt thuốc đang dùng, dị ứng và bệnh nền sạch gọn để mang đi khám bác sĩ.
- **`/knowledge` (Góc Chuyên Gia & Báo Cáo AI)**: Phòng lab kiểm thử Hybrid Search (`hybrid` / `vector` / `keyword`), báo cáo benchmark 50 câu, kết quả Before/After QLoRA LLM và 6 biểu đồ ML 300 DPI.

---

## 5. Hướng dẫn cài đặt & chạy nhanh

### Yêu cầu môi trường
- **Node.js** `>= 20` (khuyến nghị Node `22+` để chạy trực tiếp file `.ts` khi ingest/benchmark)
- **Python** `3.11–3.13` cho `ml_service/.venv`
- **Tài khoản Supabase** (PostgreSQL + `pgvector` + Auth)
- **Ollama** (tùy chọn để chạy LLM `tu-thuoc-pharmacist` / `qwen2.5:3b` cục bộ trên máy có RAM/VRAM phù hợp)

### Bước 1: Cấu hình Supabase
1. Tạo file `.env.local` từ mẫu [.env.example](.env.example) và điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. Trong **Supabase SQL Editor**, lần lượt chạy 4 file trong thư mục `supabase/`:
   - [supabase/schema.sql](supabase/schema.sql)
   - [supabase/rls_policies.sql](supabase/rls_policies.sql)
   - [supabase/hybrid_rag.sql](supabase/hybrid_rag.sql)
   - [supabase/chat_sessions.sql](supabase/chat_sessions.sql)

### Bước 2: Cài thư viện Web & Python AI/ML
```powershell
npm install

cd ml_service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..
```

### Bước 3: Nạp kho 134 Dược thư VN (`804` chunks) & cài Ollama Dược sĩ AI
```powershell
# Kiểm tra mô hình Ollama (kéo qwen2.5:3b dự phòng & đăng ký tu-thuoc-pharmacist nếu đã có file GGUF)
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-ollama.ps1

# Bật FastAPI tạm thời rồi nạp 804 chunks Dược thư VN vào Supabase pgvector
npm run ingest:drugs
```

### Bước 4: Khởi chạy 1-Click trên Windows
- **Bật toàn bộ hệ thống** (FastAPI `:8000`, Ollama `:11434`, warm-up embedding/LLM, Next.js `:3000` và mở trình duyệt):
  - Nhấp đúp [start-app.bat](start-app.bat) hoặc chạy:
    ```powershell
    npm run dev:all
    ```
- **Dừng các máy chủ cổng `3000` và `8000`**:
  - Nhấp đúp [stop-app.bat](stop-app.bat) hoặc chạy:
    ```powershell
    npm run stop:all
    ```

---

## 6. Lệnh kiểm thử & tái lập huấn luyện

```powershell
# 1. Kiểm thử API FastAPI & các kịch bản đặc thù VN (trùng Paracetamol, Aspirin + Hoạt huyết dưỡng não, Mẹ Hoa)
ml_service\.venv\Scripts\python.exe ml_service\scripts\test_api_vn_cases.py

# 2. Chạy lại bộ benchmark RAG 50 câu (yêu cầu Next.js :3000 + FastAPI :8000 đang chạy)
npm run benchmark:rag
ml_service\.venv\Scripts\python.exe ml_service\scripts\plot_rag_benchmark.py

# 3. Kiểm tra mã nguồn & build sản phẩm
npm run lint
npm run build

# 4. (Tùy chọn) Tái lập fine-tune QLoRA & xuất GGUF sang Ollama trong môi trường GPU (.venv_llm)
ml_service\.venv_llm\Scripts\python.exe ml_service\scripts\prepare_llm_dataset.py
ml_service\.venv_llm\Scripts\python.exe ml_service\scripts\train_llm_qlora.py --max-steps 120
ml_service\.venv_llm\Scripts\python.exe ml_service\scripts\export_llm_to_ollama.py
```

---

## 7. Miễn trừ trách nhiệm y khoa

Mọi cảnh báo tương tác thuốc, phân tích tuân thủ và câu trả lời từ Trợ lý Dược sĩ AI chỉ nhằm mục đích **hỗ trợ tra cứu thông tin và nâng cao an toàn dùng thuốc tại gia đình**, không thay thế chẩn đoán, kê đơn hay chỉ định trực tiếp của bác sĩ và dược sĩ chuyên môn. Khi có triệu chứng bất thường hoặc tình huống khẩn cấp, hãy liên hệ ngay cơ sở y tế gần nhất.
