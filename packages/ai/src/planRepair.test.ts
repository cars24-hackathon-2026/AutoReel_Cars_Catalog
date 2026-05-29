import { describe, expect, it } from "vitest";
import { parseOrRepairOpenAiPlan } from "./planRepair.js";
import type { GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";

const car: NormalizedCar = {
  id: "11403695190",
  source: "mock",
  make: "Hyundai",
  model: "Creta",
  year: 2018,
  price: "Rs 8.72 lakh",
  city: "New Delhi",
  fuel: "Petrol",
  transmission: "Automatic",
  odometerKm: 46500,
  ownerCount: 1,
  color: "White",
  highlights: ["Automatic compact SUV"],
  features: ["Touchscreen visible in interior image"],
  imperfections: [],
  trustSignals: []
};

const images: NormalizedImage[] = [
  {
    id: "front",
    url: "http://localhost/front.svg",
    source: "mock",
    index: 0,
    roleHint: "front exterior",
    status: "validated"
  },
  {
    id: "interior",
    url: "http://localhost/interior.svg",
    source: "mock",
    index: 1,
    roleHint: "dashboard and cabin interior",
    status: "validated"
  }
];

const options: GenerateOptions = {
  reelCount: 1,
  durationSec: 10,
  language: "en",
  reelMode: "product_reel",
  naturalLanguageIntent: "Make a premium reel",
  aspectRatio: "9:16",
  audioMode: "voiceover",
  imageAssetMode: "mixed_original_plus_ai_enhanced",
  voiceStrategy: "auto"
};

const voice: ReelPlan["selectedVoice"] = {
  provider: "mock",
  label: "Mock",
  rationale: "test",
  language: "en"
};

describe("OpenAI plan repair", () => {
  it("repairs shorthand selling points, scenes and subtitles into a strict ReelPlan", () => {
    const plan = parseOrRepairOpenAiPlan({
      raw: {
        sellingPoints: ["Automatic SUV", "Family cabin", "White exterior"],
        scenes: [
          { narration: "Start with the Creta exterior", visual: "front" },
          { narration: "Show the cabin and touchscreen", visual: "interior" },
          { narration: "Mention automatic city convenience" },
          { narration: "End with a short test drive CTA" }
        ],
        subtitles: ["Creta exterior", "Cabin", "Automatic", "Book test drive"],
        renderDirectives: { aspectRatio: "9:16" }
      },
      requestId: "req",
      car,
      images,
      rejectedImages: [],
      options,
      selectedVoice: voice
    });

    expect(plan.sellingPoints[0]).toMatchObject({ label: "Automatic SUV", source: "metadata" });
    expect(plan.scenes[0]?.sceneId).toBe("scene-1");
    expect(plan.scenes[0]?.imageId).toBe("front");
    expect(plan.scenes[1]?.type).toBe("interior");
    expect(plan.subtitles[0]).toMatchObject({ index: 1, text: "Start with the Creta exterior." });
    expect(plan.renderDirectives.width).toBe(1080);
    expect(plan.warnings.some((warning) => warning.code === "OPENAI_PLAN_REPAIRED")).toBe(true);
  });
});
