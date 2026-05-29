import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "glass-input w-full rounded-card px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-steel/50",
        className
      )}
      {...props}
    />
  );
}
