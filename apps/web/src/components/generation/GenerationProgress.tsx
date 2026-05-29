"use client";

import { Loader2, Play, RefreshCw } from "lucide-react";
import { generateReel } from "@/lib/api";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GenerationTimeline } from "./GenerationTimeline";
import { RenderWarnings } from "./RenderWarnings";

export function GenerationProgress() {
  const {
    car,
    images,
    options,
    isGenerating,
    startGeneration,
    finishGeneration,
    failGeneration,
    output
  } = useReelStore();
  const canGenerate = Boolean(car && images.length);

  async function onGenerate() {
    if (!car || !images.length) return;
    startGeneration();
    try {
      const response = await generateReel({
        inputSource: car.source,
        car,
        images,
        options
      });
      finishGeneration(response);
    } catch (error) {
      failGeneration(error instanceof Error ? error.message : "Generation failed.");
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-ink">Generation</h2>
          <p className="text-sm text-slate-600">Input, timing, voice, render and output readiness.</p>
        </div>
        <Button
          disabled={!canGenerate || isGenerating}
          onClick={onGenerate}
          icon={isGenerating ? <Loader2 className="animate-spin" size={18} /> : output ? <RefreshCw size={18} /> : <Play size={18} />}
        >
          {output ? "Regenerate" : "Generate reel"}
        </Button>
      </div>
      <GenerationTimeline />
      <RenderWarnings />
    </Card>
  );
}
