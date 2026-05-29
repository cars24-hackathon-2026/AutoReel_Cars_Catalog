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
              step.state === "done" && "border-emerald-300/25 bg-emerald-400/10 text-emerald-200",
              step.state === "running" && "border-signal/35 bg-signal/10 text-signal",
              step.state === "warning" && "border-amber-300/25 bg-amber-400/10 text-amber-200",
              step.state === "failed" && "border-red-300/25 bg-red-400/10 text-red-200",
              step.state === "idle" && "border-white/10 bg-white/5 text-steel"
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
