import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full rounded-card border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-ink outline-none transition focus:border-petrol focus:ring-4 focus:ring-cyan-100",
        className
      )}
      {...props}
    />
  );
}
