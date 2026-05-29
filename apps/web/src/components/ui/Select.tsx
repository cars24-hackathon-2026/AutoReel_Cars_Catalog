import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "glass-input w-full rounded-card px-3 py-2.5 text-sm font-semibold text-ink outline-none transition",
        className
      )}
      {...props}
    />
  );
}
