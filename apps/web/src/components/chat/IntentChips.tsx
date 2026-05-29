import { Badge } from "@/components/ui/Badge";
import type { GenerateOptions } from "@cars24/shared";

export function IntentChips({ options, intent }: { options: GenerateOptions; intent: string }) {
  const chips = [
    modeLabel(options.reelMode),
    `${options.durationSec}s`,
    `${options.reelCount} reel${options.reelCount > 1 ? "s" : ""}`,
    languageLabel(options.language),
    intent.toLowerCase().includes("family") ? "Family buyer" : undefined,
    intent.toLowerCase().includes("premium") ? "Premium tone" : undefined
  ].filter(Boolean);
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <Badge key={chip}>{chip}</Badge>
      ))}
    </div>
  );
}

function modeLabel(value: string) {
  return value
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function languageLabel(value: string) {
  if (value === "auto") return "Auto language";
  if (value === "hi") return "Hindi";
  if (value === "hinglish") return "Hinglish";
  return "English";
}
