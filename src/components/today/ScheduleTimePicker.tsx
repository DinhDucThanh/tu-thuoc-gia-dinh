"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { ApothecaryInput } from "@/components/ui/apothecary-field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PRESET_TIMES = ["07:00", "12:00", "18:30", "20:00"];

interface ScheduleTimePickerProps {
  timesOfDay: string[];
  onChange: (next: string[]) => void;
}

/** Bộ chọn khung giờ uống thuốc theo ngày (chọn nhanh hoặc thêm giờ tùy chỉnh). */
export function ScheduleTimePicker({
  timesOfDay,
  onChange,
}: ScheduleTimePickerProps) {
  const [customTime, setCustomTime] = React.useState("09:00");

  const toggleTime = (time: string) => {
    if (timesOfDay.includes(time)) {
      if (timesOfDay.length > 1) onChange(timesOfDay.filter((t) => t !== time));
      return;
    }
    onChange([...timesOfDay, time].sort());
  };

  return (
    <div className="space-y-2">
      <label className="block text-[14px] font-semibold text-[#14281D]">
        Khung giờ uống trong ngày
      </label>
      <div className="flex flex-wrap gap-1.5">
        {Array.from(new Set([...PRESET_TIMES, ...timesOfDay]))
          .sort()
          .map((time) => {
            const selected = timesOfDay.includes(time);
            return (
              <button
                key={time}
                type="button"
                onClick={() => toggleTime(time)}
                className={cn(
                  "min-h-[36px] rounded-xl px-3 text-[13px] font-bold tabular-nums transition-colors",
                  selected
                    ? "bg-[#C85A32] text-[#FFFDF9]"
                    : "bg-[#EFECE4] text-[#14281D] hover:bg-[#E3DDD2]",
                )}
              >
                {time}
              </button>
            );
          })}
      </div>
      <div className="flex gap-2">
        <ApothecaryInput
          type="time"
          value={customTime}
          onChange={(e) => setCustomTime(e.target.value)}
          className="w-36"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (customTime && !timesOfDay.includes(customTime)) {
              onChange([...timesOfDay, customTime].sort());
            }
          }}
          className="min-h-[42px] rounded-xl px-3.5 text-[13px] font-semibold"
        >
          <Plus className="h-4 w-4" />
          Thêm giờ
        </Button>
      </div>
    </div>
  );
}
