"use client";

import { useReelStore } from "@/store/useReelStore";
import { Select } from "@/components/ui/Select";

export function LanguageSelector() {
  const { options, setOption } = useReelStore();
  return (
    <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
      Language
      <Select value={options.language} onChange={(event) => setOption("language", event.target.value as typeof options.language)}>
        <option value="auto">Auto</option>
        <option value="en">English</option>
        <option value="hi">Hindi</option>
        <option value="hinglish">Hinglish</option>
      </Select>
    </label>
  );
}
