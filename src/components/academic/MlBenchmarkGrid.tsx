"use client";

import * as React from "react";
import Image from "next/image";
import { BarChart3, ChevronDown, ChevronUp, Cpu, FileImage } from "lucide-react";
import type { MlModelBenchmark } from "@/types/medical";

interface MlBenchmarkGridProps {
  benchmarks: MlModelBenchmark[];
}

/** Lưới đánh giá hiệu năng thật của 4 mô hình ML đọc trực tiếp từ /api/ml/metrics. */
export function MlBenchmarkGrid({ benchmarks }: MlBenchmarkGridProps) {
  const [items, setItems] = React.useState<MlModelBenchmark[]>(benchmarks);
  const [sourceLabel, setSourceLabel] = React.useState("metrics_summary.json & PNG 300 DPI");
  const [openCharts, setOpenCharts] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    let active = true;
    fetch("/api/ml/metrics")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { benchmarks?: MlModelBenchmark[]; source?: string } | null) => {
        if (!active || !data?.benchmarks?.length) return;
        setItems(data.benchmarks);
        setSourceLabel(
          data.source === "fastapi_live"
            ? "FastAPI Live · metrics_summary.json"
            : "Số liệu huấn luyện thực tế · 300 DPI",
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 font-serif text-[19px] font-semibold text-[#14281D]">
          <BarChart3 className="h-5 w-5 text-[#1B4332]" />
          <span>Bảng chỉ số hiệu năng 4 mô hình Machine Learning</span>
        </div>
        <span className="rounded-full bg-[#EFECE4] px-3.5 py-1 font-mono text-[12px] font-semibold text-[#1B4332]">
          {sourceLabel}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((model) => {
          const chartFile = model.chartPath.split("/").pop() ?? "";
          const showChart = Boolean(openCharts[model.id]);
          return (
            <article key={model.id} className="surface-apothecary flex flex-col justify-between rounded-[20px] p-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-[18px] font-semibold text-[#14281D]">{model.displayName}</h3>
                    <p className="mt-0.5 text-[13px] font-medium text-[#425449]">{model.algorithm}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFECE4] px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#14281D]">
                    <Cpu className="h-3.5 w-3.5 text-[#C85A32]" />
                    {model.modelFile}
                  </span>
                </div>

                <div className="space-y-1.5 rounded-xl bg-[#F7F5F0] p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-[13px] font-semibold text-[#425449]">{model.primaryMetricLabel}</span>
                    <span className="font-mono text-[18px] font-bold text-[#1B4332]">{model.primaryMetricDisplay}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#E3DDD2]">
                    <div className="h-full rounded-full bg-[#1B4332]" style={{ width: `${Math.min(100, model.primaryMetricValue)}%` }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {model.secondaryMetrics.map((metric) => (
                    <div key={metric.label} className="rounded-xl bg-[#F7F5F0] px-3 py-2">
                      <p className="text-[12px] text-[#425449]">{metric.label}</p>
                      <p className="mt-0.5 font-mono text-[14px] font-bold text-[#14281D]">{metric.value}</p>
                    </div>
                  ))}
                </div>

                <p className="text-[14px] leading-relaxed text-[#425449]">{model.summary}</p>
              </div>

              <div className="mt-3 space-y-2.5 border-t border-[#E3DDD2] pt-3">
                <div className="flex items-center justify-between gap-2 font-mono text-[12px] text-[#425449]">
                  <span className="flex items-center gap-1.5 truncate">
                    <FileImage className="h-4 w-4 shrink-0 text-[#C85A32]" />
                    <span className="truncate">{model.chartPath}</span>
                  </span>
                  {chartFile ? (
                    <button
                      type="button"
                      onClick={() => setOpenCharts((p) => ({ ...p, [model.id]: !p[model.id] }))}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#EFECE4] px-2.5 py-1 font-sans text-[12px] font-bold text-[#1B4332] hover:bg-[#E3DDD2]"
                    >
                      {showChart ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      {showChart ? "Ẩn biểu đồ" : "Xem biểu đồ"}
                    </button>
                  ) : null}
                </div>
                {showChart && chartFile ? (
                  <Image
                    src={`/api/ml/charts/${chartFile}`}
                    alt={model.displayName}
                    width={1200}
                    height={500}
                    unoptimized
                    className="h-auto w-full rounded-xl border border-[#E3DDD2] bg-white"
                  />
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
