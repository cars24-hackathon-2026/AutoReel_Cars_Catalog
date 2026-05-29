"use client";

import { Download, Images, Settings, WandSparkles } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";

export function MobileBottomBar() {
  const { images, output } = useReelStore();
  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-4 rounded-card border border-slate-200 bg-white/95 p-1 shadow-lift backdrop-blur lg:hidden">
      {[
        { label: "Create", icon: WandSparkles, active: true },
        { label: "Images", icon: Images, badge: images.length },
        { label: "Settings", icon: Settings },
        { label: "Output", icon: Download, badge: output?.videos.length ?? 0 }
      ].map((item) => (
        <a
          key={item.label}
          href={`#${item.label.toLowerCase()}`}
          className="relative flex flex-col items-center gap-1 rounded-md px-2 py-2 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
        >
          <item.icon size={17} />
          <span>{item.label}</span>
          {item.badge ? (
            <span className="absolute right-2 top-1 rounded-full bg-signal px-1.5 text-[10px] text-ink">
              {item.badge}
            </span>
          ) : null}
        </a>
      ))}
    </nav>
  );
}
