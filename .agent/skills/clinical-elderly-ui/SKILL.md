---
name: clinical-elderly-ui
description: Design high-contrast, accessible, warm clinical healthcare interfaces optimized for both elderly patients (70+ years old) and family caregivers, eliminating generic AI SaaS dashboard tropes.
---

# Clinical & Elderly-First UI Design System

When building or redesigning any UI page or component in this project, strictly follow these rules:

1. **Anti-AI-Slop Rules (Cấm tuyệt đối)**:
   - NO pastel mint/teal gradient backgrounds or nested glowing borders (`border-teal-200 bg-teal-50/50` stacked inside each other).
   - NO developer jargon or ML metrics (`ML #1..4`, `RRF`, `pgvector`, `tsvector`, `DDI`, `ROC-AUC`) on patient-facing screens (`/`, `/medicines`, `/family`). Translate all warnings into plain, empathetic Vietnamese.
   - NO tiny badges or dense 4-column stat grids on the home screen.

2. **Color & Contrast (Chuẩn y tế độ tương phản cao WCAG AAA)**:
   - Canvas background: Warm off-white (`#F8FAFC` or `#FAF9F6`), never sterile neon-tinted white.
   - Card surface: Pure `#FFFFFF` with crisp `1px solid #CBD5E1` borders and subtle elevation (`shadow-sm`), maximum 2 levels of visual depth.
   - Typography color: Deep ink `#0F172A` for primary text, `#334155` for secondary text.
   - Semantic accents (used sparingly for action & safety only):
     - Primary Action: Deep Medical Emerald `#0F766E` (hover `#115E59`) with white bold text.
     - Critical Warning / Allergy: High-contrast Red `#DC2626` on `#FEF2F2` with thick left accent border.
     - Reminder / Expiring Soon: Warm Amber `#B45309` on `#FFFBEB`.

3. **Elderly-Friendly Typography & Touch Targets**:
   - Base body text: Minimum `16px` (`text-base`), medication names `20px–24px` (`text-xl` to `text-2xl font-bold`), page titles `26px–30px`.
   - Primary action buttons (e.g., "TÔI ĐÃ UỐNG THUỐC"): Minimum height `56px` (`h-14`), full-width on mobile, clear icon + bold verb label.
   - Generous whitespace: At least `20px–24px` (`gap-5` or `gap-6`) between cards so fingers never tap the wrong item.

4. **Information Hierarchy (1 màn hình = 1 việc chính)**:
   - `/` (Hôm nay): Focus 70% visual weight on the single "Next Dose" card and giant "TÔI ĐÃ UỐNG THUỐC" button. Secondary doses and quick pharmacist chat sit cleanly below.
   - `/medicines` (Tủ thuốc): Clean scannable list showing Drug Name, Plain-Vietnamese Purpose, Remaining Stock, and Expiry Date. Top action bar with 2 big buttons: "Chụp ảnh hộp thuốc" and "+ Thêm thuốc".
   - `/family` (Hỏi Dược sĩ & Gia đình): Large, readable chat interface first, with member switcher pills (`min-h-[44px]`) and clear red allergy alerts.
   - `/knowledge` (Góc Chuyên Gia): The ONLY route allowed to display technical RAG scores, vector metrics, and ML model benchmarks for academic evaluation.
