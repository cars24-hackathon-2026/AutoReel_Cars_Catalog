import type { ApiWarning, RenderResult } from "@cars24/shared";
import { Badge } from "@/components/ui/Badge";

export function ReelSummary({ video, warnings = [] }: { video: RenderResult; warnings?: ApiWarning[] }) {
  const plan = video.plan;
  const codes = new Set([...plan.warnings, ...warnings].map((warning) => warning.code));
  const hasOpenAiFallback = codes.has("OPENAI_FALLBACK") || codes.has("OPENAI_KEY_MISSING") || codes.has("MOCK_AI_PLAN");
  const curation = hasOpenAiFallback ? "Fallback planner" : codes.has("OPENAI_PLAN_REPAIRED") ? "OpenAI repaired" : "OpenAI direct";
  const imageCards = codes.has("AI_IMAGE_ASSET_GENERATED")
    ? "OpenAI cards"
    : codes.has("AI_IMAGE_ASSET_FALLBACK") ||
        codes.has("AI_IMAGE_ASSETS_DISABLED") ||
        codes.has("AI_IMAGE_ASSETS_KEY_MISSING") ||
        !plan.scenes.some((scene) => scene.assetStrategy !== "original")
      ? "Original images"
      : "AI cards pending";
  const audio = codes.has("MOCK_AUDIO")
    ? "Mock/silent"
    : codes.has("ELEVENLABS_FALLBACK")
      ? "Audio fallback"
      : plan.selectedVoice.provider === "elevenlabs"
        ? "ElevenLabs"
        : "Mock";
  const statusClass = (ok: boolean) =>
    ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800";
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <div className="rounded-card bg-slate-50 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Voice</p>
        <p className="mt-1 text-sm font-black text-ink">{plan.selectedVoice.label || plan.selectedVoice.provider}</p>
        <p className="text-xs text-slate-500">
          {plan.selectedVoice.language} · {audio}
        </p>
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
      <div className="rounded-card bg-slate-50 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">AI status</p>
        <p className="mt-1 text-sm font-black text-ink">{curation}</p>
        <p className="text-xs text-slate-500">{imageCards}</p>
      </div>
      <div className="sm:col-span-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <Badge className={statusClass(!hasOpenAiFallback)}>{curation}</Badge>
          <Badge className={statusClass(codes.has("AI_IMAGE_ASSET_GENERATED"))}>{imageCards}</Badge>
          <Badge className={statusClass(audio === "ElevenLabs")}>{audio}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.sellingPoints.slice(0, 4).map((point) => (
            <Badge key={`${point.label}-${point.source}`}>{point.label}</Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
