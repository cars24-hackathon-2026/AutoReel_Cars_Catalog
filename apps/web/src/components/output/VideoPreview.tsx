"use client";

import { Clipboard, Play } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { DebugPlanDrawer } from "@/components/generation/DebugPlanDrawer";
import { DownloadActions } from "./DownloadActions";

export function VideoPreview() {
  const { car, images, isGenerating, output } = useReelStore();
  const video = output?.videos[0];
  const previewImage = video?.plan.scenes[0]?.imageUrl || images[0]?.url;
  const status = isGenerating ? "Rendering" : video ? "Ready" : "Preview";
  const consumerUrl = car ? `${API_BASE}/api/cars/${encodeURIComponent(car.id)}/generated-content` : undefined;

  return (
    <section id="output" className="flex h-full w-full flex-col items-center justify-center gap-4">
      <div className="group relative aspect-[9/16] w-full max-w-[560px] overflow-hidden rounded-2xl border border-white/10 bg-[#09090b] shadow-lift">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-background" />
        {video ? (
          <video controls playsInline src={video.url} className="absolute inset-0 z-10 h-full w-full bg-black object-contain" />
        ) : previewImage ? (
          <img src={previewImage} alt="Generated reel preview" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_45%_48%,rgba(186,195,255,0.20),transparent_34%),linear-gradient(150deg,#07070a_0%,#15172a_42%,#43123d_68%,#07161c_100%)]" />
        )}

        {!video ? (
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-cyan-500/25 via-fuchsia-500/10 to-transparent" />
        ) : null}

        {!video ? (
          <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent to-black/35 p-4 opacity-0 transition duration-300 group-hover:opacity-100">
            <div className="flex items-center justify-between">
              <span className="glass-card inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-xs font-bold text-white">
                <span className="h-2 w-2 rounded-full bg-signal" />
                {status}
              </span>
            </div>
            <div className="flex flex-1 items-center justify-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur">
                <Play className="ml-1" size={42} fill="currentColor" />
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {video ? (
        <div className="flex flex-wrap justify-center gap-2">
          <DownloadActions url={video.url} />
          {consumerUrl ? <ConsumerApiAction url={consumerUrl} /> : null}
          <DebugPlanDrawer />
        </div>
      ) : null}
    </section>
  );
}

function ConsumerApiAction({ url }: { url: string }) {
  return (
    <Button
      variant="secondary"
      icon={<Clipboard size={18} />}
      onClick={() => {
        void navigator.clipboard?.writeText(url);
      }}
      title={url}
    >
      Consumer API
    </Button>
  );
}
