"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AuthIntroPanel } from "./AuthIntroPanel";

type AuthMode = "login" | "signup";

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email hoặc mật khẩu chưa đúng.";
  if (m.includes("user already registered")) return "Email này đã được đăng ký tài khoản.";
  if (m.includes("password should be at least 6")) return "Mật khẩu cần tối thiểu 6 ký tự.";
  if (m.includes("email not confirmed")) {
    return "Tài khoản chưa xác nhận email. Hãy kiểm tra hộp thư đến của bạn.";
  }
  return message;
}

/** Giao diện Đăng nhập / Đăng ký đồng bộ phong cách Warm Editorial Apothecary. */
export function AuthCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "/";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const [mode, setMode] = React.useState<AuthMode>("login");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
          return;
        }
        router.replace(nextPath);
        router.refresh();
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim() || email.trim().split("@")[0] } },
      });
      if (error) {
        setErrorMsg(translateAuthError(error.message));
        return;
      }
      if (data.session) {
        router.replace(nextPath);
        router.refresh();
      } else {
        setNoticeMsg("Đã tạo tài khoản! Vui lòng mở email để xác nhận trước khi đăng nhập.");
        setMode("login");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 items-center gap-6 lg:grid-cols-12">
      <AuthIntroPanel />

      <section className="surface-ticket overflow-hidden rounded-[24px] lg:col-span-7">
        <div className="flex gap-1.5 bg-[#FBF0EA]/85 p-3">
          {(
            [
              { id: "login", label: "Đăng nhập" },
              { id: "signup", label: "Đăng ký mới" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setErrorMsg(null);
              }}
              className={cn(
                "min-h-[40px] flex-1 rounded-xl text-[14px] font-bold transition-all",
                mode === tab.id ? "bg-[#14281D] text-[#FFFDF9] shadow-xs" : "text-[#425449] hover:bg-[#FFFDF9]/70",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          {errorMsg ? (
            <div role="alert" className="rounded-xl border-l-4 border-l-[#B91C1C] bg-[#FDF2F2] px-3.5 py-2.5 text-[14px] font-medium text-[#8A1515]">
              {errorMsg}
            </div>
          ) : null}

          {noticeMsg ? (
            <div className="flex items-start gap-2 rounded-xl border-l-4 border-l-[#1B4332] bg-[#E6EFE9] px-3.5 py-2.5 text-[14px] font-medium text-[#14281D]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4332]" />
              <span>{noticeMsg}</span>
            </div>
          ) : null}

          {mode === "signup" ? (
            <div>
              <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Tên người đại diện gia đình</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#425449]" />
                <ApothecaryInput value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ví dụ: Gia đình Bác Minh" className="pl-10" />
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#425449]" />
              <ApothecaryInput required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@giadinh.vn" className="pl-10" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[14px] font-semibold text-[#14281D]">Mật khẩu</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#425449]" />
              <ApothecaryInput
                required
                minLength={6}
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="pl-10 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-2 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-[#425449] hover:bg-[#E3DDD2]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" disabled={submitting} className="h-12 min-h-[48px] w-full rounded-2xl bg-[#1B4332] text-[15px] font-bold text-[#FFFDF9] hover:bg-[#14281D]">
            {submitting ? "Đang xử lý..." : mode === "login" ? "Đăng nhập vào tủ thuốc" : "Tạo tài khoản gia đình"}
          </Button>
        </form>
      </section>
    </div>
  );
}
