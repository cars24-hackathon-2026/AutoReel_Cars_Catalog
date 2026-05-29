"use client";

import { useReelStore } from "@/store/useReelStore";
import { Select } from "@/components/ui/Select";

export function DurationSelector() {
  const { options, setOption } = useReelStore();
  return (
    <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
      Duration
      <Select value={options.durationSec} onChange={(event) => setOption("durationSec", Number(event.target.value) as typeof options.durationSec)}>
        {[10, 15, 20, 25, 30].map((duration) => (
          <option key={duration} value={duration}>
            {duration}s
          </option>
        ))}
      </Select>
    </label>
  );
}
