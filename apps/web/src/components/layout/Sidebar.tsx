"use client";

import { CarFront, Home, Link2, LogOut, Menu, Moon, Plus, Settings, SquarePen, Sun, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useUiStore, type NotificationState } from "@/store/useUiStore";
import { useAuthStore } from "@/store/useAuthStore";

const navItems = [
  { label: "Home", icon: Home, href: "/" },
  { label: "URL input", icon: Link2, href: "#create", active: true },
  { label: "Manual input", icon: SquarePen, href: "#create" }
];

const stateStyles: Record<NotificationState, string> = {
  processing: "bg-signal",
  done: "bg-leaf",
  error: "bg-red-400"
};

export function Sidebar() {
  const { theme, setTheme, mobileSidebarOpen, setMobileSidebarOpen, notifications } = useUiStore();
  const { logout } = useAuthStore();
  const recent = notifications.slice(0, 5);

  return (
    <>
      <button
        type="button"
        className="glass-panel fixed left-3 top-3 z-[60] flex h-10 w-10 items-center justify-center rounded-card text-ink md:hidden"
        onClick={() => setMobileSidebarOpen(true)}
        aria-label="Open sidebar"
      >
        <Menu size={22} />
      </button>
      {mobileSidebarOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/45 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close sidebar backdrop"
        />
      ) : null}
      <nav
        className={cn(
          "glass-panel fixed left-0 top-0 z-50 flex h-screen w-[72px] flex-col items-center py-4 shadow-lift",
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <button
          type="button"
          className="mb-3 flex h-12 w-12 items-center justify-center rounded-card bg-primary-container text-white shadow-glow"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Reel Studio"
          title="Reel Studio"
        >
          <CarFront size={29} strokeWidth={2.5} />
        </button>
        <button type="button" className="mb-3 rounded-card p-2 text-steel md:hidden" onClick={() => setMobileSidebarOpen(false)} aria-label="Close sidebar">
          <X size={18} />
        </button>
        <div className="mb-4 h-px w-10 bg-white/10" />
        <a
          href="#create"
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-card bg-signal/20 text-signal hover:bg-signal/25"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="New reel"
          title="New reel"
        >
          <Plus size={25} />
        </a>

        <div className="flex flex-col gap-2">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              title={item.label}
              className={cn(
                "relative flex h-12 w-12 items-center justify-center rounded-card text-steel hover:bg-white/10 hover:text-ink",
                item.active && "bg-primary-container text-white shadow-glow hover:bg-primary-container hover:text-white"
              )}
              onClick={() => setMobileSidebarOpen(false)}
            >
              {item.active ? <span className="absolute -left-3 h-8 w-1.5 rounded-r-full bg-signal" /> : null}
              <item.icon size={23} strokeWidth={item.active ? 2.6 : 2.2} />
            </a>
          ))}
        </div>

        <div className="mt-5 flex min-h-0 flex-1 flex-col items-center gap-2 overflow-hidden">
          {recent.length ? (
            recent.map((item) => (
              <a
                key={item.id}
                href="#output"
                className="relative flex h-10 w-12 items-center justify-center rounded-card text-steel hover:bg-white/10 hover:text-ink"
                title={`${item.title}: ${item.body}`}
                onClick={() => setMobileSidebarOpen(false)}
              >
                <CarFront size={19} />
                <span className={cn("absolute right-2 top-2 h-2.5 w-2.5 rounded-full ring-2 ring-background", stateStyles[item.state])} />
              </a>
            ))
          ) : (
            <span className="h-2.5 w-2.5 rounded-full bg-white/25" title="No reels yet" />
          )}
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 border-t border-white/10 pt-4">
          <a
            href="/settings"
            title="Settings"
            className="flex h-12 w-12 items-center justify-center rounded-card text-steel hover:bg-white/10 hover:text-ink"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <Settings size={23} />
          </a>
          <button
            type="button"
            title="Logout"
            className="flex h-12 w-12 items-center justify-center rounded-card text-steel hover:bg-red-500/20 hover:text-red-400 transition"
            onClick={() => {
              logout();
              setMobileSidebarOpen(false);
            }}
            aria-label="Logout"
          >
            <LogOut size={23} />
          </button>
          <div className="flex w-12 flex-col rounded-full border border-white/10 bg-surface/70 p-1">
            <button
              type="button"
              className={cn("flex h-9 items-center justify-center rounded-full", theme === "light" ? "bg-primary-container text-white" : "text-steel hover:bg-white/10")}
              onClick={() => setTheme("light")}
              aria-label="Light mode"
              title="Light mode"
            >
              <Sun size={17} />
            </button>
            <button
              type="button"
              className={cn("flex h-9 items-center justify-center rounded-full", theme === "dark" ? "bg-primary-container text-white" : "text-steel hover:bg-white/10")}
              onClick={() => setTheme("dark")}
              aria-label="Dark mode"
              title="Dark mode"
            >
              <Moon size={17} />
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
