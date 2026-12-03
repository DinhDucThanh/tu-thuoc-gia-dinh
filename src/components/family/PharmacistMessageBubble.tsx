import {
  AlertOctagon,
  BookOpenCheck,
  MessageCircleHeart,
  ShieldAlert,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types/medical";

interface PharmacistMessageBubbleProps {
  message: ChatMessage;
}

/** Bong bóng hội thoại phẳng 2 lớp, chữ ≥ 16px kèm cảnh báo đỏ rõ ràng. */
export function PharmacistMessageBubble({
  message,
}: PharmacistMessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-2xl rounded-2xl rounded-br-sm bg-[#0F766E] px-5 py-4 text-base text-white shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium text-teal-100">
            <User className="h-4 w-4" />
            <span>Câu hỏi cho {message.memberName ?? "gia đình"}</span>
            <span>· {message.timestampLabel}</span>
          </div>
          <p className="leading-relaxed font-medium">{message.content}</p>
        </div>
      </div>
    );
  }

  const isDanger = message.safetyAlert?.level === "danger";

  return (
    <div className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2 text-base font-bold text-[#0F766E]">
          <MessageCircleHeart className="h-5 w-5" />
          <span>Trợ lý Dược sĩ gia đình</span>
        </div>
        <span className="text-sm text-[#334155]">
          Áp dụng cho: {message.memberName} · {message.timestampLabel}
        </span>
      </div>

      {message.safetyAlert ? (
        <div
          role="alert"
          className={cn(
            "rounded-xl border border-l-4 p-4 text-base leading-relaxed",
            isDanger
              ? "border-[#DC2626]/30 border-l-[#DC2626] bg-[#FEF2F2] text-[#991B1B]"
              : "border-[#B45309]/30 border-l-[#B45309] bg-[#FFFBEB] text-[#B45309]",
          )}
        >
          <div className="mb-1.5 flex items-center gap-2 text-base font-bold">
            {isDanger ? (
              <AlertOctagon className="h-5 w-5 shrink-0 text-[#DC2626]" />
            ) : (
              <ShieldAlert className="h-5 w-5 shrink-0 text-[#B45309]" />
            )}
            <span>{message.safetyAlert.title}</span>
          </div>
          <p className="font-medium">{message.safetyAlert.detail}</p>
        </div>
      ) : null}

      <p className="text-base leading-relaxed text-[#0F172A]">
        {message.content}
      </p>

      {message.citations && message.citations.length > 0 ? (
        <div className="space-y-2 border-t border-slate-200 pt-3">
          <div className="flex items-center gap-2 text-base font-bold text-[#0F766E]">
            <BookOpenCheck className="h-5 w-5" />
            <span>Tài liệu hướng dẫn đã đối chiếu</span>
          </div>
          <ul className="space-y-1.5 text-base text-[#334155]">
            {message.citations.map((cit) => (
              <li key={cit.id}>
                <strong className="text-[#0F172A]">{cit.title}</strong> ({cit.source}):{" "}
                {cit.excerpt}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {message.disclaimer ? (
        <p className="border-t border-slate-200 pt-3 text-sm italic text-[#334155]">
          {message.disclaimer}
        </p>
      ) : null}
    </div>
  );
}
