import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn("rounded-card border border-slate-200 bg-white shadow-soft", className)}
      {...props}
    />
  );
}
