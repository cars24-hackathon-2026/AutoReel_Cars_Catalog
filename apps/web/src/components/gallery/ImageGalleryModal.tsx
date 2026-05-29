"use client";

import { useEffect } from "react";
import type { NormalizedImage, ReelPlan } from "@cars24/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function ImageGalleryModal({
  images,
  index,
  onClose,
  onIndex,
  usedMap
}: {
  images: NormalizedImage[];
  index: number | null;
  onClose: () => void;
  onIndex: (index: number) => void;
  usedMap: Map<string, ReelPlan["scenes"][number]>;
}) {
  const image = index === null ? undefined : images[index];
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (index === null) return;
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onIndex(Math.max(0, index - 1));
      if (event.key === "ArrowRight") onIndex(Math.min(images.length - 1, index + 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onClose, onIndex]);

  return (
    <Modal open={index !== null && Boolean(image)} title={`Image ${(index ?? 0) + 1} of ${images.length}`} onClose={onClose}>
      {image ? (
        <div className="space-y-3 sm:space-y-4">
          <div className="relative overflow-hidden rounded-card border border-white/10 bg-black/30">
            <img src={image.url} alt={image.roleHint || "Vehicle image"} className="max-h-[60vh] w-full object-contain sm:max-h-[70vh]" />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-black text-ink truncate">{image.roleHint || "Vehicle image"}</p>
              <p className="text-xs sm:text-sm text-steel">
                {usedMap.get(image.id) ? `Used in ${usedMap.get(image.id)?.type}` : "Validated candidate"}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button variant="secondary" onClick={() => onIndex(Math.max(0, (index ?? 0) - 1))} icon={<ChevronLeft size={18} />}>
                Prev
              </Button>
              <Button variant="secondary" onClick={() => onIndex(Math.min(images.length - 1, (index ?? 0) + 1))} icon={<ChevronRight size={18} />}>
                Next
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
