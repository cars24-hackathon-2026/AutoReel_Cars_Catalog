import { describe, expect, it } from "vitest";
import { getWordBudget, normalizeSceneTimings } from "./timing.js";
import type { ReelPlan } from "@cars24/shared";

describe("timing helpers", () => {
  it("uses smaller Hindi/Hinglish word budgets", () => {
    expect(getWordBudget(15, "hinglish").max).toBeLessThan(getWordBudget(15, "en").max);
  });

  it("normalizes scenes without gaps", () => {
    const plan = {
      requestId: "x",
      car: { id: "1", source: "mock", highlights: [], features: [], imperfections: [], trustSignals: [] },
      reelMode: "product_reel",
      language: "en",
      targetDurationSec: 15,
      actualPlannedDurationSec: 15,
      selectedVoice: { provider: "mock", rationale: "test", language: "en" },
      sellingPoints: [],
      rejectedImages: [],
      scenes: [0, 1, 2].map((index) => ({
        sceneId: `s${index}`,
        order: index,
        type: index === 2 ? "cta" : "exterior",
        imageId: "img",
        imageUrl: "mock",
        imageRole: "mock",
        startSec: index * 5,
        endSec: index * 5 + 5,
        durationSec: 5,
        voiceoverText: "Line",
        subtitleText: "Line",
        overlayText: "Line",
        safeTextRegion: { x: 0, y: 0.75, w: 1, h: 0.2, reason: "bottom" },
        motion: { type: "push_in", intensity: "subtle" },
        transition: "cut",
        assetStrategy: "original"
      })),
      fullVoiceoverText: "Line. Line. Line.",
      subtitles: [],
      renderDirectives: {
        aspectRatio: "9:16",
        width: 1080,
        height: 1920,
        fps: 30,
        avoidCropSubject: true,
        backgroundStrategy: "blurred_fill"
      },
      warnings: []
    } satisfies ReelPlan;
    const normalized = normalizeSceneTimings(plan, 18);
    expect(normalized.scenes[0]?.startSec).toBe(0);
    expect(normalized.scenes.at(-1)?.endSec).toBe(18);
  });
});
