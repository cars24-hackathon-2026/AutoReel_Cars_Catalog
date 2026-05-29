"use client";

import { Download, Images, Settings, WandSparkles } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";

export function MobileBottomBar() {
  const { images, output } = useReelStore();
  return (
    <nav className="glass-panel fixed inset-x-3 bottom-3 z-40 grid grid-cols-4 rounded-card p-1 shadow-lift lg:hidden">
      {[
        { label: "Create", icon: WandSparkles, active: true },
        { label: "Images", icon: Images, badge: images.length },
        { label: "Settings", icon: Settings, href: "/settings" },
        { label: "Output", icon: Download, badge: output?.videos.length ?? 0 }
      ].map((item) => (
        <a
          key={item.label}
          href={item.href ?? `#${item.label.toLowerCase()}`}
          className="relative flex flex-col items-center gap-1 rounded-md px-2 py-2 text-[11px] font-bold text-steel transition hover:bg-white/10 hover:text-ink"
        >
          <item.icon size={17} />
          <span>{item.label}</span>
          {item.badge ? (
            <span className="absolute right-2 top-1 rounded-full bg-primary-container px-1.5 text-[10px] text-white">
              {item.badge}
            </span>
          ) : null}
        </a>
      ))}
    </nav>
  );
}
