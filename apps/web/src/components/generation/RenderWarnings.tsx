"use client";

import { AlertTriangle } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";

export function RenderWarnings() {
  const { warnings } = useReelStore();
  const unique = [...new Set(warnings)].filter(Boolean);
  if (!unique.length) return null;
  return (
    <div className="rounded-card border border-amber-200 bg-amber-50 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-black text-amber-900">
        <AlertTriangle size={17} />
        Warnings
      </div>
      <div className="space-y-1">
        {unique.slice(-5).map((warning) => (
          <p key={warning} className="text-sm font-semibold leading-5 text-amber-900">
            {warning}
          </p>
        ))}
      </div>
    </div>
  );
}
