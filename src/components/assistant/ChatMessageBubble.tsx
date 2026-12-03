import {
  AlertOctagon,
  BookOpenCheck,
  Bot,
  ShieldAlert,
  Sparkles,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types/medical";

interface ChatMessageBubbleProps {
  message: ChatMessage;
}

/** Hiển thị một tin nhắn hội thoại kèm khối cảnh báo đỏ, chip ML và trích dẫn RAG. */
export function ChatMessageBubble({ message }: ChatMessageBubbleProps) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-2xl rounded-2xl rounded-br-sm bg-teal-600 px-4 py-3 text-sm text-white shadow-xs">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] text-teal-100">
            <User className="h-3.5 w-3.5" />
            <span>Câu hỏi · {message.memberName ?? "Thành viên"}</span>
            <span>· {message.timestampLabel}</span>
          </div>
          <p className="leading-relaxed">{message.content}</p>
        </div>
      </div>
    );
  }

  const isDanger = message.safetyAlert?.level === "danger";

  return (
    <div className="flex items-start gap-3">
      <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 sm:flex">
        <Bot className="h-4 w-4" />
      </div>

      <div className="flex-1 space-y-3 rounded-2xl rounded-tl-sm border border-teal-100 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            <span>Trợ lý Dược phẩm Hybrid RAG + ML</span>
          </div>
          <span className="text-[11px] text-slate-400">
            Đối chiếu: {message.memberName} · {message.timestampLabel}
          </span>
        </div>

        {message.safetyAlert ? (
          <div
            className={cn(
              "rounded-xl border p-3.5 text-xs leading-relaxed",
              isDanger
                ? "border-red-300 bg-red-50 text-red-900"
                : "border-amber-200 bg-amber-50 text-amber-900",
            )}
          >
            <div className="mb-1 flex items-center gap-1.5 font-bold">
              {isDanger ? (
                <AlertOctagon className="h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>{message.safetyAlert.title}</span>
            </div>
            <p>{message.safetyAlert.detail}</p>
          </div>
        ) : null}

        {message.mlInsights && message.mlInsights.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {message.mlInsights.map((insight) => (
              <Badge key={insight} variant="teal">
                {insight}
              </Badge>
            ))}
          </div>
        ) : null}

        <p className="text-sm leading-relaxed text-slate-800">
          {message.content}
        </p>

        {message.citations && message.citations.length > 0 ? (
          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <BookOpenCheck className="h-3.5 w-3.5 text-teal-600" />
              <span>Nguồn trích dẫn từ kho tri thức (drug_documents)</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {message.citations.map((cit) => (
                <div
                  key={cit.id}
                  className="rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {cit.title}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      Điểm {cit.hybridScore}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-teal-700">{cit.source}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                    {cit.excerpt}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {message.disclaimer ? (
          <p className="border-t border-slate-100 pt-2.5 text-[11px] italic text-slate-500">
            {message.disclaimer}
          </p>
        ) : null}
      </div>
    </div>
  );
}
