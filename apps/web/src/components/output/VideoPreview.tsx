"use client";

import { Film } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { DebugPlanDrawer } from "@/components/generation/DebugPlanDrawer";
import { DownloadActions } from "./DownloadActions";
import { ReelSummary } from "./ReelSummary";

export function VideoPreview() {
  const { output } = useReelStore();
  if (!output?.videos.length) {
    return (
      <div id="output">
        <EmptyState title="Output waiting" body="Generate a reel and the final MP4 preview will appear here." />
      </div>
    );
  }
  return (
    <Card id="output" className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-5">
        <div className="flex items-center gap-2">
          <Film size={18} className="text-petrol" />
          <h2 className="text-lg font-black text-ink">Final video</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <DownloadActions url={output.videos[0]!.url} />
          <DebugPlanDrawer />
        </div>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-card bg-slate-950 shadow-lift">
          <video controls playsInline src={output.videos[0]!.url} className="aspect-[9/16] w-full bg-slate-950 object-contain" />
        </div>
        <div className="space-y-4">
          <ReelSummary video={output.videos[0]!} warnings={output.warnings} />
          <div className="space-y-2">
            <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">Selected scenes</h3>
            {output.videos[0]!.plan.scenes.map((scene) => (
              <div key={scene.sceneId} className="rounded-card border border-slate-200 bg-white p-3">
                <p className="text-sm font-black text-ink">
                  {scene.order + 1}. {scene.overlayText}
                </p>
                <p className="text-sm leading-5 text-slate-600">{scene.voiceoverText}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
