"use client";

import { Loader2, Play, RefreshCw } from "lucide-react";
import { useGenerateReelAction } from "@/lib/useGenerateReelAction";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GenerationTimeline } from "./GenerationTimeline";
import { RenderWarnings } from "./RenderWarnings";

export function GenerationProgress() {
  const { canGenerate, generate, isGenerating, output } = useGenerateReelAction();

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-ink">Generation</h2>
          <p className="text-sm text-steel">Input, timing, voice, render and output readiness.</p>
        </div>
        <Button
          disabled={!canGenerate || isGenerating}
          onClick={generate}
          icon={isGenerating ? <Loader2 className="animate-spin" size={18} /> : output ? <RefreshCw size={18} /> : <Play size={18} />}
        >
          {isGenerating ? "Generating..." : output ? "Regenerate" : "Generate reel"}
        </Button>
      </div>
      <GenerationTimeline />
      <RenderWarnings />
    </Card>
  );
}
