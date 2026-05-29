"use client";

import { useReelStore } from "@/store/useReelStore";
import { Select } from "@/components/ui/Select";

export function VoiceStrategySelector() {
  const { options, setOption } = useReelStore();
  return (
    <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
      Voice
      <Select value={options.voiceStrategy} onChange={(event) => setOption("voiceStrategy", event.target.value as typeof options.voiceStrategy)}>
        <option value="auto">Auto voice</option>
        <option value="fallback">Fallback voice</option>
      </Select>
    </label>
  );
}
