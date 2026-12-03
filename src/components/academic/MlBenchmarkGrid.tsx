import { BarChart3, Cpu, FileImage } from "lucide-react";
import type { MlModelBenchmark } from "@/types/medical";

interface MlBenchmarkGridProps {
  benchmarks: MlModelBenchmark[];
}

/** Lưới đánh giá hiệu năng 4 mô hình Machine Learning phục vụ bảo vệ đồ án. */
export function MlBenchmarkGrid({ benchmarks }: MlBenchmarkGridProps) {
  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 font-serif text-[19px] font-semibold text-[#14281D]">
          <BarChart3 className="h-5 w-5 text-[#1B4332]" />
          <span>Bảng chỉ số hiệu năng 4 mô hình Machine Learning</span>
        </div>
        <span className="rounded-full bg-[#EFECE4] px-3.5 py-1 font-mono text-[12px] font-semibold text-[#1B4332]">
          metrics_summary.json &amp; PNG 300 DPI
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {benchmarks.map((model) => (
          <article
            key={model.id}
            className="surface-apothecary flex flex-col justify-between rounded-[20px] p-5"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-serif text-[18px] font-semibold text-[#14281D]">
                    {model.displayName}
                  </h3>
                  <p className="mt-0.5 text-[13px] font-medium text-[#425449]">
                    {model.algorithm}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFECE4] px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#14281D]">
                  <Cpu className="h-3.5 w-3.5 text-[#C85A32]" />
                  {model.modelFile}
                </span>
              </div>

              <div className="space-y-1.5 rounded-xl bg-[#F7F5F0] p-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[13px] font-semibold text-[#425449]">
                    {model.primaryMetricLabel}
                  </span>
                  <span className="font-mono text-[18px] font-bold text-[#1B4332]">
                    {model.primaryMetricDisplay}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#E3DDD2]">
                  <div
                    className="h-full rounded-full bg-[#1B4332]"
                    style={{ width: `${model.primaryMetricValue}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {model.secondaryMetrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl bg-[#F7F5F0] px-3 py-2"
                  >
                    <p className="text-[12px] text-[#425449]">{metric.label}</p>
                    <p className="mt-0.5 font-mono text-[14px] font-bold text-[#14281D]">
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-[14px] leading-relaxed text-[#425449]">
                {model.summary}
              </p>
            </div>

            <div className="mt-3 flex items-center gap-2 border-t border-[#E3DDD2] pt-3 font-mono text-[12px] text-[#425449]">
              <FileImage className="h-4 w-4 shrink-0 text-[#C85A32]" />
              <span className="truncate">{model.chartPath}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
