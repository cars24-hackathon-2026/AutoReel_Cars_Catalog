"use client";

import { useMemo, useState } from "react";
import { Images, Maximize2 } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";
import { Card } from "@/components/ui/Card";
import { ImageGalleryModal } from "./ImageGalleryModal";

export function GalleryStrip() {
  const { images, output } = useReelStore();
  const [index, setIndex] = useState<number | null>(null);
  const usedMap = useMemo(() => {
    const map = new Map();
    output?.videos[0]?.plan.scenes.forEach((scene) => map.set(scene.imageId, scene));
    return map;
  }, [output]);

  if (!images.length) {
    return null;
  }

  return (
    <Card id="images" className="space-y-3 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Images size={18} className="text-signal" />
          <h2 className="text-sm font-black text-ink">Images</h2>
        </div>
        <button
          type="button"
          onClick={() => setIndex(0)}
          className="inline-flex items-center gap-2 rounded-card border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-xs font-bold text-steel transition hover:bg-white/10 hover:text-ink"
        >
          <Maximize2 size={14} />
          View all {images.length}
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-8">
        {images.slice(0, 8).map((image, imageIndex) => (
          <button
            key={image.id}
            type="button"
            onClick={() => setIndex(imageIndex)}
            className="group relative aspect-[4/3] overflow-hidden rounded-card border border-white/10 bg-surface-high text-left transition hover:border-signal/45 hover:shadow-glow"
          >
            <img src={image.url} alt={image.roleHint || "Vehicle image"} className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
            <Maximize2 className="absolute right-2 top-2 text-white opacity-0 transition group-hover:opacity-100" size={16} />
          </button>
        ))}
      </div>
      <ImageGalleryModal images={images} index={index} onClose={() => setIndex(null)} onIndex={setIndex} usedMap={usedMap} />
    </Card>
  );
}
