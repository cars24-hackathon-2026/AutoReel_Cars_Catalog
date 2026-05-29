"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: ReactNode;
};

export function Button({ className, variant = "primary", icon, children, ...props }: ButtonProps) {
  const variants = {
    primary:
      "border border-white/15 bg-primary-container text-white shadow-glow hover:-translate-y-0.5 hover:border-signal/50 hover:bg-[#3547a6]",
    secondary: "border border-white/15 bg-white/5 text-ink hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10",
    ghost: "bg-transparent text-steel hover:bg-white/10 hover:text-ink",
    danger: "border border-red-300/25 bg-red-500/20 text-red-100 hover:bg-red-500/30"
  };
  return (
    <button
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-card px-4 py-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-45",
        variants[variant],
        className
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
