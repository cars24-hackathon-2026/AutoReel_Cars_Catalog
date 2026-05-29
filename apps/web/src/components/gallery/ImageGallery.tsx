"use client";

import { useMemo, useState } from "react";
import { Images } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ImageGalleryModal } from "./ImageGalleryModal";
import { ImageThumbnail } from "./ImageThumbnail";
import { RejectedImagesDrawer } from "./RejectedImagesDrawer";

export function ImageGallery() {
  const { images, rejectedImages, output } = useReelStore();
  const [index, setIndex] = useState<number | null>(null);
  const usedMap = useMemo(() => {
    const map = new Map();
    output?.videos[0]?.plan.scenes.forEach((scene) => map.set(scene.imageId, scene));
    return map;
  }, [output]);

  if (!images.length) {
    return (
      <EmptyState
        title="No usable images"
        body="Validated vehicle photos will appear here after resolving a car ID, URL, or manual upload."
      />
    );
  }

  return (
    <Card id="images" className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Images size={18} className="text-petrol" />
          <h2 className="text-lg font-black text-ink">Gallery</h2>
        </div>
        <span className="text-sm font-bold text-slate-500">{images.length} validated</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
        {images.map((image, imageIndex) => (
          <ImageThumbnail key={image.id} image={image} used={usedMap.get(image.id)} onClick={() => setIndex(imageIndex)} />
        ))}
      </div>
      <RejectedImagesDrawer images={rejectedImages} />
      <ImageGalleryModal images={images} index={index} onClose={() => setIndex(null)} onIndex={setIndex} usedMap={usedMap} />
    </Card>
  );
}
