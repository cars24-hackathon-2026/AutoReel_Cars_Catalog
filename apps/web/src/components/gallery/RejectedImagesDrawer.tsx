"use client";

import { useState } from "react";
import type { NormalizedImage } from "@cars24/shared";
import { Button } from "@/components/ui/Button";

export function RejectedImagesDrawer({ images }: { images: NormalizedImage[] }) {
  const [open, setOpen] = useState(false);
  if (!images.length) return null;
  return (
    <div className="rounded-card border border-slate-200 bg-slate-50 p-3">
      <Button variant="ghost" className="w-full justify-between" onClick={() => setOpen((value) => !value)}>
        {images.length} rejected image{images.length === 1 ? "" : "s"}
      </Button>
      {open ? (
        <div className="mt-3 space-y-2">
          {images.map((image) => (
            <div key={image.id} className="rounded-card bg-white p-3 text-sm text-slate-600">
              <p className="font-bold text-ink">{image.roleHint || image.url}</p>
              <p>{image.rejectionReason || "Rejected by validation"}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
