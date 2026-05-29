"use client";

import type { NormalizedImage, ReelPlan } from "@cars24/shared";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";

export function ImageThumbnail({
  image,
  used,
  onClick
}: {
  image: NormalizedImage;
  used?: ReelPlan["scenes"][number];
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -3, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "group relative aspect-[4/3] overflow-hidden rounded-card border bg-slate-100 text-left shadow-sm transition",
        used ? "border-signal ring-2 ring-signal/30" : "border-slate-200"
      )}
      onClick={onClick}
    >
      <img
        src={image.url}
        alt={image.roleHint || "Vehicle image"}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        loading="lazy"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-2">
        <p className="line-clamp-1 text-xs font-bold text-white">{image.roleHint || `Image ${image.index + 1}`}</p>
      </div>
      <div className="absolute left-2 top-2 flex gap-1">
        <Badge className="border-white/20 bg-white/85 text-ink">{image.status}</Badge>
        {used ? <Badge className="border-signal bg-signal text-ink">Used</Badge> : null}
      </div>
    </motion.button>
  );
}
