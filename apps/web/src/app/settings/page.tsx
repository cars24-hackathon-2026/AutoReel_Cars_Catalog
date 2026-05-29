"use client";

import { AppShell } from "@/components/layout/AppShell";
import { ControlsPanel } from "@/components/controls/ControlsPanel";
import { Toast } from "@/components/ui/Toast";
import { useReelStore } from "@/store/useReelStore";

export default function SettingsPage() {
  const { resolveError } = useReelStore();
  return (
    <AppShell>
      <div className="h-full overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-4">
          <div>
            <h1 className="text-3xl font-black text-ink">Settings</h1>
            <p className="mt-1 text-sm text-steel">Reel style, timing, language, voice, and image asset controls.</p>
          </div>
          <ControlsPanel />
        </div>
      </div>
      <Toast message={resolveError} />
    </AppShell>
  );
}
