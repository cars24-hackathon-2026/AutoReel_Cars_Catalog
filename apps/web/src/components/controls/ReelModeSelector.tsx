"use client";

import { useReelStore } from "@/store/useReelStore";
import { Select } from "@/components/ui/Select";

export function ReelModeSelector() {
  const { options, setOption } = useReelStore();
  return (
    <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
      Style
      <Select value={options.reelMode} onChange={(event) => setOption("reelMode", event.target.value as typeof options.reelMode)}>
        <option value="product_reel">Product reel</option>
        <option value="car_story">Car story</option>
        <option value="influencer_walkthrough">Influencer-style walkthrough</option>
        <option value="lifestyle_composite">Lifestyle composite</option>
        <option value="premium_showroom">Premium showroom</option>
        <option value="budget_value_buyer">Budget/value buyer</option>
        <option value="family_practicality">Family practicality</option>
      </Select>
    </label>
  );
}
