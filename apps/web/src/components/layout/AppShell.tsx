"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { Header } from "./Header";
import { MobileBottomBar } from "./MobileBottomBar";
import { Sidebar } from "./Sidebar";
import { useUiStore } from "@/store/useUiStore";

export function AppShell({ children }: { children: ReactNode }) {
  const { theme } = useUiStore();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="relative h-screen overflow-hidden bg-background text-ink">
      <div className="pointer-events-none fixed inset-0 bg-[var(--page-bg)]" />
      <Sidebar />
      <Header />
      <main className="relative z-10 h-screen overflow-hidden pb-20 pt-16 md:pb-0 md:pl-[72px]">
        {children}
      </main>
      <MobileBottomBar />
    </div>
  );
}
