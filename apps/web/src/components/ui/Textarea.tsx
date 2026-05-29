import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "glass-input w-full resize-none rounded-card px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-steel/50",
        className
      )}
      {...props}
    />
  );
}
