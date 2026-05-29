import type { RenderResult } from "@cars24/shared";
import { Badge } from "@/components/ui/Badge";

export function ReelSummary({ video }: { video: RenderResult }) {
  const plan = video.plan;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-card bg-slate-50 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Voice</p>
        <p className="mt-1 text-sm font-black text-ink">{plan.selectedVoice.label || plan.selectedVoice.provider}</p>
        <p className="text-xs text-slate-500">{plan.selectedVoice.language}</p>
      </div>
      <div className="rounded-card bg-slate-50 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Duration</p>
        <p className="mt-1 text-sm font-black text-ink">{video.durationSec.toFixed(1)}s</p>
        <p className="text-xs text-slate-500">Target {plan.targetDurationSec}s</p>
      </div>
      <div className="rounded-card bg-slate-50 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Scenes</p>
        <p className="mt-1 text-sm font-black text-ink">{plan.scenes.length}</p>
        <p className="text-xs text-slate-500">9:16 MP4</p>
      </div>
      <div className="sm:col-span-3">
        <div className="flex flex-wrap gap-2">
          {plan.sellingPoints.slice(0, 4).map((point) => (
            <Badge key={`${point.label}-${point.source}`}>{point.label}</Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
