"use client";

import { useReelStore } from "@/store/useReelStore";
import { Select } from "@/components/ui/Select";

export function ReelCountSelector() {
  const { options, setOption } = useReelStore();
  return (
    <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
      Reels
      <Select value={options.reelCount} onChange={(event) => setOption("reelCount", Number(event.target.value) as typeof options.reelCount)}>
        {[1, 2, 3, 4].map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
      </Select>
    </label>
  );
}
