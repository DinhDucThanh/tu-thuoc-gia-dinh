# Quy tắc dự án — Tủ Thuốc Gia Đình

## 1. Ngăn xếp công nghệ (Tech Stack)
- **Framework:** Next.js (App Router)
- **Ngôn ngữ:** TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **UI Components:** Shadcn/UI
- **Icons:** Lucide React (`lucide-react`)
- **Backend / Database / Auth:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **AI:** Gemini API (`GEMINI_API_KEY` dùng ở phía server)

## 2. Ngôn ngữ giao diện & giao tiếp
- **Giao diện người dùng:** 100% tiếng Việt (nhãn, nút bấm, thông báo lỗi, placeholder, tiêu đề, metadata...).
- **Giao tiếp & giải thích:** Luôn giải thích ngắn gọn, rõ ràng bằng tiếng Việt.

## 3. Quy chuẩn mã nguồn & kiến trúc
- **Giới hạn kích thước component:** Mỗi file component phải **dưới 200 dòng code**. Nếu vượt quá, cần tách thành các component con hoặc hook/helper riêng biệt.
- **Tổ chức thư mục:** Sử dụng cấu trúc `src/` với App Router (`src/app`), `src/components`, `src/lib`, v.v.
- **Bảo mật:** Không để lộ `GEMINI_API_KEY` ở phía client (`NEXT_PUBLIC_*`). Mọi lời gọi Gemini API phải thực hiện qua Server Actions hoặc Route Handlers.

