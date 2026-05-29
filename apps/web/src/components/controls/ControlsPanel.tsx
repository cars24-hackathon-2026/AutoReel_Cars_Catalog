import { SlidersHorizontal } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { DurationSelector } from "./DurationSelector";
import { ImageAssetModeSelector } from "./ImageAssetModeSelector";
import { LanguageSelector } from "./LanguageSelector";
import { ReelCountSelector } from "./ReelCountSelector";
import { ReelModeSelector } from "./ReelModeSelector";
import { VoiceStrategySelector } from "./VoiceStrategySelector";

export function ControlsPanel() {
  return (
    <Card id="settings" className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <SlidersHorizontal size={18} className="text-signal" />
        <h2 className="text-lg font-black text-ink">Reel settings</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <ReelModeSelector />
        <DurationSelector />
        <ReelCountSelector />
        <LanguageSelector />
        <VoiceStrategySelector />
        <ImageAssetModeSelector />
      </div>
    </Card>
  );
}
