import { describe, expect, it } from "vitest";
import { parseVoiceLibrary, selectVoice } from "./voiceSelection.js";

describe("voice selection", () => {
  it("ignores placeholder voice IDs", () => {
    const parsed = parseVoiceLibrary('[{"id":"replace_male_hindi_voice","label":"x","languageHints":["hi"],"tone":[]}]');
    expect(parsed).toHaveLength(0);
  });

  it("falls back to mock when no voice exists", () => {
    const selected = selectVoice({
      options: {
        reelCount: 1,
        durationSec: 15,
        language: "auto",
        reelMode: "product_reel",
        naturalLanguageIntent: "Make it Hinglish",
        aspectRatio: "9:16",
        audioMode: "voiceover",
        imageAssetMode: "mixed_original_plus_ai_enhanced",
        voiceStrategy: "auto"
      },
      car: { id: "1", source: "mock", highlights: [], features: [], imperfections: [], trustSignals: [] },
      localMockAi: false
    });
    expect(selected.provider).toBe("mock");
    expect(selected.language).toBe("hinglish");
  });
});
