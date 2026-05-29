"use client";

import { CheckCircle2, Circle, Loader2, TriangleAlert } from "lucide-react";
import { motion } from "framer-motion";
import { useReelStore } from "@/store/useReelStore";
import { cn } from "@/lib/cn";

export function GenerationTimeline() {
  const { generationSteps } = useReelStore();
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {generationSteps.map((step) => {
        const Icon =
          step.state === "done" ? CheckCircle2 : step.state === "running" ? Loader2 : step.state === "failed" || step.state === "warning" ? TriangleAlert : Circle;
        return (
          <motion.div
            key={step.label}
            layout
            className={cn(
              "flex items-center gap-2 rounded-card border p-3 text-sm font-bold",
              step.state === "done" && "border-emerald-200 bg-emerald-50 text-emerald-800",
              step.state === "running" && "border-cyan-200 bg-cyan-50 text-cyan-800",
              step.state === "warning" && "border-amber-200 bg-amber-50 text-amber-800",
              step.state === "failed" && "border-red-200 bg-red-50 text-red-800",
              step.state === "idle" && "border-slate-200 bg-white text-slate-500"
            )}
          >
            <Icon size={18} className={step.state === "running" ? "animate-spin" : ""} />
            {step.label}
          </motion.div>
        );
      })}
    </div>
  );
}
