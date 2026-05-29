import type { GenerateOptions, NormalizedCar, ReelPlan } from "@cars24/shared";

export type VoiceLibraryEntry = {
  id: string;
  label: string;
  languageHints: string[];
  tone: string[];
};

export function parseVoiceLibrary(raw?: string): VoiceLibraryEntry[] {
  if (!raw || raw === "replace_me") return [];
  try {
    const parsed = JSON.parse(raw) as VoiceLibraryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        entry.id.trim() &&
        !entry.id.startsWith("replace_") &&
        Array.isArray(entry.languageHints)
    );
  } catch {
    return [];
  }
}

export function inferLanguage(language: GenerateOptions["language"], intent = ""): ReelPlan["language"] {
  if (language !== "auto") return language;
  const lower = intent.toLowerCase();
  if (/(hinglish|hindi\+english|mix)/i.test(lower)) return "hinglish";
  if (/(hindi|हिंदी)/i.test(lower)) return "hi";
  return "en";
}

export function selectVoice(input: {
  options: GenerateOptions;
  car: NormalizedCar;
  libraryJson?: string;
  fallbackVoiceId?: string;
  localMockAi: boolean;
}): ReelPlan["selectedVoice"] {
  const language = inferLanguage(input.options.language, input.options.naturalLanguageIntent);
  if (input.localMockAi) {
    return {
      provider: "mock",
      label: "Mock studio silence",
      language,
      rationale: "Local mock mode is enabled, so no paid voice API is called."
    };
  }

  const library = parseVoiceLibrary(input.libraryJson);
  const toneTargets = toneTargetsFor(input.options.reelMode, input.options.naturalLanguageIntent);
  const scored = library
    .map((entry) => ({
      entry,
      score:
        scoreLanguage(entry, language) +
        entry.tone.reduce((sum, tone) => sum + (toneTargets.includes(tone.toLowerCase()) ? 2 : 0), 0)
    }))
    .sort((a, b) => b.score - a.score);

  const selected = scored[0]?.entry;
  if (selected) {
    return {
      provider: "elevenlabs",
      voiceId: selected.id,
      label: selected.label,
      language,
      rationale: `Selected for ${language} and ${humanMode(input.options.reelMode)} tone.`
    };
  }

  if (input.fallbackVoiceId && input.fallbackVoiceId !== "replace_me") {
    return {
      provider: "elevenlabs",
      voiceId: input.fallbackVoiceId,
      label: "Fallback ElevenLabs voice",
      language,
      rationale: "Voice library was not configured, so the legacy fallback voice is used."
    };
  }

  return {
    provider: "mock",
    label: "Mock studio silence",
    language,
    rationale: "No usable ElevenLabs voice was configured."
  };
}

function scoreLanguage(entry: VoiceLibraryEntry, language: ReelPlan["language"]) {
  const hints = entry.languageHints.map((hint) => hint.toLowerCase());
  if (language === "hinglish") return hints.some((hint) => hint.includes("hinglish") || hint.includes("hi")) ? 5 : 0;
  if (language === "hi") return hints.some((hint) => hint.includes("hi")) ? 5 : 0;
  if (language === "en") return hints.some((hint) => hint.includes("en")) ? 5 : 0;
  return 1;
}

function toneTargetsFor(mode: GenerateOptions["reelMode"], intent = "") {
  const base: Record<GenerateOptions["reelMode"], string[]> = {
    product_reel: ["product", "sales", "confident"],
    car_story: ["story", "trust", "friendly"],
    influencer_walkthrough: ["influencer", "energetic", "walkthrough"],
    lifestyle_composite: ["lifestyle", "friendly", "premium"],
    premium_showroom: ["premium", "trust", "calm"],
    budget_value_buyer: ["sales", "confident", "value"],
    family_practicality: ["friendly", "trust", "warm"]
  };
  const lower = intent.toLowerCase();
  return [...base[mode], ...lower.split(/[^a-z]+/).filter(Boolean)];
}

function humanMode(mode: GenerateOptions["reelMode"]) {
  return mode.replace(/_/g, " ");
}
