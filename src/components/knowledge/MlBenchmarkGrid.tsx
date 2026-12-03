import { BarChart3, Cpu, FileImage } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { MlModelBenchmark } from "@/types/medical";

interface MlBenchmarkGridProps {
  benchmarks: MlModelBenchmark[];
}

/** Bảng thẻ tóm tắt hiệu năng 4 mô hình Machine Learning trong ml_service/. */
export function MlBenchmarkGrid({ benchmarks }: MlBenchmarkGridProps) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-base font-bold text-slate-900">
          <BarChart3 className="h-4 w-4 text-teal-600" />
          <span>Bảng chỉ số hiệu năng 4 mô hình Machine Learning</span>
        </div>
        <Badge variant="teal">Xuất báo cáo: metrics_summary.json &amp; PNG 300 DPI</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {benchmarks.map((model) => (
          <article
            key={model.id}
            className="flex flex-col justify-between rounded-2xl border border-teal-100 bg-white p-4 shadow-xs"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {model.displayName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">{model.algorithm}</p>
                </div>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  <Cpu className="h-3 w-3 text-teal-600" />
                  {model.modelFile}
                </Badge>
              </div>

              <div className="space-y-1.5 rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {model.primaryMetricLabel}
                  </span>
                  <span className="font-bold text-teal-800">
                    {model.primaryMetricDisplay}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-teal-100">
                  <div
                    className="h-full rounded-full bg-teal-600"
                    style={{ width: `${model.primaryMetricValue}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {model.secondaryMetrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <p className="text-[11px] text-slate-500">{metric.label}</p>
                    <p className="mt-0.5 font-bold text-slate-900">{metric.value}</p>
                  </div>
                ))}
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                {model.summary}
              </p>
            </div>

            <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-500">
              <FileImage className="h-3.5 w-3.5 text-teal-600" />
              <span className="truncate">{model.chartPath}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
