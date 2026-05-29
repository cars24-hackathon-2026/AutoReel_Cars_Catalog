"use client";

import { Bell, Download, Film, UserCircle } from "lucide-react";
import { useState } from "react";
import { useGenerateReelAction } from "@/lib/useGenerateReelAction";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/store/useUiStore";

export function Header() {
  const [open, setOpen] = useState(false);
  const { canGenerate, generate, isGenerating, output } = useGenerateReelAction();
  const { notifications, markNotificationsRead } = useUiStore();
  const videoUrl = output?.videos[0]?.url;
  const unread = notifications.filter((item) => !item.read).length;

  return (
    <header className="glass-panel fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between px-3 pl-16 md:left-[72px] md:px-5 md:pl-5">
      <div className="flex min-w-0 items-center gap-4 md:gap-7">
        <h1 className="truncate text-xl font-black tracking-[0] text-ink md:text-2xl">Reel Studio</h1>
        <nav className="hidden items-center gap-7 font-mono text-sm font-bold sm:flex">
          <a href="#create" className="border-b-2 border-signal pb-1 text-signal">
            Drafts
          </a>
          <a href="#output" className="text-steel transition hover:text-ink">
            Templates
          </a>
          <a href="#images" className="text-steel transition hover:text-ink">
            Library
          </a>
        </nav>
      </div>
      <div className="flex items-center gap-2 md:gap-4">
        <div className="relative">
          <button
            className="relative rounded-card p-2 text-steel transition hover:bg-white/10 hover:text-signal"
            aria-label="Notifications"
            title="Notifications"
            onClick={() => {
              setOpen((value) => !value);
              markNotificationsRead();
            }}
          >
            <Bell size={22} />
            {unread ? <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-signal ring-2 ring-background" /> : null}
          </button>
          {open ? (
            <div className="glass-card absolute right-0 top-12 w-[min(340px,calc(100vw-1rem))] overflow-hidden rounded-card p-2 shadow-lift">
              <div className="px-3 py-2">
                <p className="text-sm font-black text-ink">Notifications</p>
                <p className="font-mono text-xs font-bold text-steel">{notifications.length ? "Latest reel activity" : "No reel activity yet"}</p>
              </div>
              <div className="max-h-72 overflow-auto">
                {notifications.slice(0, 6).map((item) => (
                  <div key={item.id} className="rounded-card px-3 py-2 transition hover:bg-white/10">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "h-2.5 w-2.5 rounded-full",
                          item.state === "processing" && "bg-signal",
                          item.state === "done" && "bg-emerald-300",
                          item.state === "error" && "bg-red-300"
                        )}
                      />
                      <p className="truncate text-sm font-bold text-ink">{item.title}</p>
                    </div>
                    <p className="mt-1 text-sm leading-5 text-steel">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        {videoUrl ? (
          <a
            href={videoUrl}
            download
            className="hidden min-h-11 items-center justify-center gap-2 rounded-card border border-white/15 bg-white/5 px-4 py-2 text-sm font-bold text-ink transition hover:-translate-y-0.5 hover:bg-white/10 sm:inline-flex"
          >
            <Download size={18} />
            Export
          </a>
        ) : null}
        <button
          type="button"
          onClick={generate}
          disabled={!canGenerate || isGenerating}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-card border border-white/15 bg-primary-container px-3 py-2 text-sm font-bold text-white shadow-glow transition hover:-translate-y-0.5 hover:border-signal/50 disabled:cursor-not-allowed disabled:opacity-45 md:px-5"
        >
          <Film size={18} />
          <span className="hidden sm:inline">{isGenerating ? "Generating..." : "Generate Video"}</span>
        </button>
        <button className="hidden rounded-full border border-white/20 p-1 text-ink transition hover:border-signal/50 hover:text-signal sm:block" aria-label="Profile" title="Profile">
          <UserCircle size={30} />
        </button>
      </div>
    </header>
  );
}
