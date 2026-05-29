"use client";

import { cn } from "@/lib/cn";

export function Tabs<T extends string>({
  value,
  options,
  onChange
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-card border border-slate-200 bg-slate-100 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-semibold transition",
            value === option.value ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
