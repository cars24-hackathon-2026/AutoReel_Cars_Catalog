"use client";

import { AlertTriangle } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";

export function RenderWarnings() {
  const { warnings } = useReelStore();
  const unique = [...new Set(warnings)].filter(Boolean);
  if (!unique.length) return null;
  return (
    <div className="rounded-card border border-amber-300/25 bg-amber-400/10 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-black text-amber-100">
        <AlertTriangle size={17} />
        Warnings
      </div>
      <div className="space-y-1">
        {unique.slice(-5).map((warning) => (
          <p key={warning} className="text-sm font-semibold leading-5 text-amber-100/85">
            {warning}
          </p>
        ))}
      </div>
    </div>
  );
}
