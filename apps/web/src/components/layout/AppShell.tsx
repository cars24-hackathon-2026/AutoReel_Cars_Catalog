import type { ReactNode } from "react";
import { Header } from "./Header";
import { MobileBottomBar } from "./MobileBottomBar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#FEF3C7_0,#F8FAFC_28%,#EFF6FF_62%,#F8FAFC_100%)] text-ink">
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-7">{children}</main>
      <MobileBottomBar />
    </div>
  );
}
