import { BarChart3, Cpu, FileImage } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { MlModelBenchmark } from "@/types/medical";

interface MlBenchmarkGridProps {
  benchmarks: MlModelBenchmark[];
}

/** Bảng tóm tắt hiệu năng 4 mô hình Machine Learning phục vụ đánh giá chuyên môn. */
export function MlBenchmarkGrid({ benchmarks }: MlBenchmarkGridProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xl font-extrabold text-[#0F172A]">
          <BarChart3 className="h-5 w-5 text-[#0F766E]" />
          <span>Bảng chỉ số hiệu năng 4 mô hình Machine Learning</span>
        </div>
        <Badge variant="teal">Báo cáo chuẩn: metrics_summary.json &amp; PNG 300 DPI</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {benchmarks.map((model) => (
          <article
            key={model.id}
            className="flex flex-col justify-between rounded-2xl border-2 border-[#CBD5E1] bg-white p-5 shadow-xs"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">
                    {model.displayName}
                  </h3>
                  <p className="mt-0.5 text-sm font-medium text-slate-600">
                    {model.algorithm}
                  </p>
                </div>
                <Badge variant="secondary" className="font-mono text-xs">
                  <Cpu className="h-3.5 w-3.5 text-[#0F766E]" />
                  {model.modelFile}
                </Badge>
              </div>

              <div className="space-y-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between text-base">
                  <span className="font-semibold text-[#0F172A]">
                    {model.primaryMetricLabel}
                  </span>
                  <span className="font-extrabold text-[#0F766E]">
                    {model.primaryMetricDisplay}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#0F766E]"
                    style={{ width: `${model.primaryMetricValue}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {model.secondaryMetrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5"
                  >
                    <p className="text-xs font-medium text-slate-600">
                      {metric.label}
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-[#0F172A]">
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-base leading-relaxed text-slate-700">
                {model.summary}
              </p>
            </div>

            <div className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-3 font-mono text-xs text-slate-600">
              <FileImage className="h-4 w-4 text-[#0F766E]" />
              <span className="truncate">{model.chartPath}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
