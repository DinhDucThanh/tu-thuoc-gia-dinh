import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Tạo Supabase client dùng trong Server Components, Server Actions và Route Handlers.
 */
export async function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Thiếu biến môi trường NEXT_PUBLIC_SUPABASE_URL hoặc NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Khi gọi từ Server Component chỉ đọc, Next.js không cho ghi cookie trực tiếp.
          // Phiên đăng nhập sẽ được làm mới qua middleware hoặc Route Handler.
        }
      },
    },
  });
}

