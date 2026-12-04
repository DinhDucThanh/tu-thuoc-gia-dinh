import type * as React from "react";
import {
  AlertOctagon,
  BookOpenCheck,
  MessageCircleHeart,
  ShieldAlert,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types/medical";

interface EditorialChatBubbleProps {
  message: ChatMessage;
}

function renderInlineBold(text: string): React.ReactNode {
  const clean = text.replace(/^#+\s*/g, "");
  const segments = clean.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#14281D]">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{seg}</span>;
  });
}

function renderFormattedMessage(content: string): React.ReactNode {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2 text-[15px] leading-[1.65] text-[#14281D]">
      {lines.map((line, idx) => {
        const isBullet = /^[•\-*]\s+/.test(line);
        if (isBullet) {
          const itemText = line.replace(/^[•\-*]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2 pl-1.5">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B4332]" aria-hidden="true" />
              <p className="flex-1">{renderInlineBold(itemText)}</p>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

/** Bong bóng tư vấn phong cách thư Dược sĩ rõ ràng, nổi bật cảnh báo chống chỉ định. */
export function EditorialChatBubble({ message }: EditorialChatBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-xl rounded-[20px] rounded-br-[6px] bg-[#14281D] px-4 py-3 text-[15px] text-[#FFFDF9] shadow-[0_10px_24px_-12px_rgba(20,40,29,0.45)]">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#D6E3DA]">
            <User className="h-3.5 w-3.5" />
            <span>Hỏi cho {message.memberName ?? "gia đình"}</span>
            <span className="rounded-full bg-[#FFFDF9]/15 px-2 py-0.5 text-[11px] tabular-nums">
              {message.timestampLabel}
            </span>
          </div>
          <p className="leading-relaxed font-medium">{message.content}</p>
        </div>
      </div>
    );
  }

  const isDanger = message.safetyAlert?.level === "danger";

  return (
    <article className="surface-apothecary space-y-3 rounded-[20px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3DDD2] pb-2.5">
        <div className="flex items-center gap-2 font-serif text-[16px] font-semibold text-[#1B4332]">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6EFE9] text-[#1B4332]">
            <MessageCircleHeart className="h-4 w-4" />
          </div>
          <span>Dược sĩ gia đình</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#425449]">
          <span>{message.memberName ? `Áp dụng cho ${message.memberName}` : "Tư vấn chung cho gia đình"}</span>
          <span className="rounded-full bg-[#EFECE4] px-2 py-0.5 tabular-nums text-[#14281D]">
            {message.timestampLabel}
          </span>
        </div>
      </div>

      {message.safetyAlert ? (
        <div
          role="alert"
          className={cn(
            "rounded-xl border-l-4 p-3.5 text-[14px] leading-relaxed",
            isDanger ? "border-l-[#B91C1C] bg-[#FDF2F2] text-[#8A1515]" : "border-l-[#C85A32] bg-[#FBF0EA] text-[#9A3D1C]",
          )}
        >
          <div className="mb-1 flex items-center gap-2 font-bold">
            {isDanger ? <AlertOctagon className="h-4 w-4 shrink-0 text-[#B91C1C]" /> : <ShieldAlert className="h-4 w-4 shrink-0 text-[#C85A32]" />}
            <span>{message.safetyAlert.title}</span>
          </div>
          <p className="font-medium">{message.safetyAlert.detail}</p>
        </div>
      ) : null}

      {message.content.trim() ? (
        renderFormattedMessage(message.content)
      ) : (
        <p className="flex items-center gap-2 text-[15px] italic text-[#425449]">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#1B4332]" aria-hidden="true" />
          Dược sĩ đang soạn câu trả lời...
        </p>
      )}

      {message.citations && message.citations.length > 0 ? (
        <div className="space-y-1.5 rounded-xl bg-[#F7F5F0] p-3.5">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#1B4332]">
            <BookOpenCheck className="h-4 w-4" />
            <span>Tài liệu hướng dẫn đã đối chiếu</span>
          </div>
          <ul className="space-y-1.5 text-[13px] leading-relaxed text-[#425449]">
            {message.citations.map((cit) => (
              <li key={cit.id}>
                <strong className="text-[#14281D]">{cit.title}</strong> ({cit.source}):{" "}
                {cit.excerpt.replace(/^#+\s*/gm, "").replace(/\*\*/g, "")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {message.disclaimer ? (
        <p className="border-t border-[#E3DDD2] pt-2.5 text-[12px] italic text-[#425449]">
          {message.disclaimer}
        </p>
      ) : null}
    </article>
  );
}
