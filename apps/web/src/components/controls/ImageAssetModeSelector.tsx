"use client";

import { useReelStore } from "@/store/useReelStore";
import { Select } from "@/components/ui/Select";

export function ImageAssetModeSelector() {
  const { options, setOption } = useReelStore();
  return (
    <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
      Image assets
      <Select value={options.imageAssetMode} onChange={(event) => setOption("imageAssetMode", event.target.value as typeof options.imageAssetMode)}>
        <option value="mixed_original_plus_ai_enhanced">Mixed original + AI</option>
        <option value="ai_enhanced_scene_cards">AI scene cards</option>
        <option value="original_only">Original only</option>
      </Select>
    </label>
  );
}
