import type { ApiWarning, GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";
import { createMockReelPlan } from "./mockAi.js";
import { createOpenAiReelPlan, hasUsableOpenAiKey } from "./openaiClient.js";
import { applyDisplayTextGuardrails } from "./textFit.js";
import { selectVoice } from "./voiceSelection.js";

export type AiRuntimeConfig = {
  localMockAi: boolean;
  enableAiImageAssets: boolean;
  openAiApiKey?: string;
  openAiCurationModel?: string;
  openAiImageModel?: string;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  elevenLabsVoiceLibraryJson?: string;
};

export async function createReelPlan(input: {
  requestId: string;
  car: NormalizedCar;
  images: NormalizedImage[];
  rejectedImages: NormalizedImage[];
  options: GenerateOptions;
  config: AiRuntimeConfig;
  catalogHighlights?: string[];
}): Promise<ReelPlan> {
  const selectedVoice = selectVoice({
    options: input.options,
    car: input.car,
    libraryJson: input.config.elevenLabsVoiceLibraryJson,
    fallbackVoiceId: input.config.elevenLabsVoiceId,
    localMockAi: input.config.localMockAi
  });

  if (!input.config.localMockAi && hasUsableOpenAiKey(input.config.openAiApiKey)) {
    try {
      return await createOpenAiReelPlan({
        config: {
          apiKey: input.config.openAiApiKey,
          curationModel: input.config.openAiCurationModel,
          imageModel: input.config.openAiImageModel
        },
        requestId: input.requestId,
        car: input.car,
        images: input.images,
        rejectedImages: input.rejectedImages,
        options: input.options,
        selectedVoice,
        catalogHighlights: input.catalogHighlights
      });
    } catch (error) {
      const warning: ApiWarning = {
        code: "OPENAI_FALLBACK",
        message: `OpenAI curation could not be normalized: ${summarizeOpenAiError(error)}`,
        recoverable: true
      };
      return applyDisplayTextGuardrails(createMockReelPlan({
        requestId: input.requestId,
        car: input.car,
        images: input.images,
        rejectedImages: input.rejectedImages,
        options: input.options,
        voiceLibraryJson: input.config.elevenLabsVoiceLibraryJson,
        fallbackVoiceId: input.config.elevenLabsVoiceId,
        warnings: [warning],
        localMockAi: false
      }));
    }
  }

  const warnings: ApiWarning[] = [];
  if (!input.config.localMockAi && !hasUsableOpenAiKey(input.config.openAiApiKey)) {
    warnings.push({
      code: "OPENAI_KEY_MISSING",
      message: "OpenAI key is missing or still set to replace_me; mock curation is used.",
      recoverable: true
    });
  }
  return applyDisplayTextGuardrails(createMockReelPlan({
    requestId: input.requestId,
    car: input.car,
    images: input.images,
    rejectedImages: input.rejectedImages,
    options: input.options,
    voiceLibraryJson: input.config.elevenLabsVoiceLibraryJson,
    fallbackVoiceId: input.config.elevenLabsVoiceId,
    warnings,
    localMockAi: input.config.localMockAi
  }));
}

function summarizeOpenAiError(error: unknown) {
  if (!(error instanceof Error)) return "unknown error.";
  if (error.name === "ZodError" || error.message.includes("invalid_type")) {
    return "the model returned JSON that still did not match the renderer schema after repair.";
  }
  return error.message.length > 220 ? `${error.message.slice(0, 220)}...` : error.message;
}

export function compressPlanScript(plan: ReelPlan): ReelPlan {
  const scenes = plan.scenes.map((scene) => {
    const compact = compactSceneLine(plan, scene);
    const budget = sceneWordBudget(plan, scene);
    const shortened = shortenToBudget(compact, budget);
    return {
      ...scene,
      voiceoverText: shortened,
      subtitleText: shortened
    };
  });
  return {
    ...plan,
    scenes,
    fullVoiceoverText: scenes.map((scene) => scene.voiceoverText).join(" "),
    subtitles: scenes.map((scene, index) => ({
      index: index + 1,
      startSec: scene.startSec,
      endSec: scene.endSec,
      text: scene.subtitleText
    })),
    warnings: [
      ...plan.warnings,
      {
        code: "SCRIPT_COMPRESSED",
        message: "Voiceover script was compressed after audio duration probing.",
        recoverable: true
      }
    ]
  };
}

function compactSceneLine(plan: ReelPlan, scene: ReelPlan["scenes"][number]) {
  const car = plan.car;
  const name = [car.year, car.make, car.model].filter(Boolean).join(" ") || "this car";
  const price = car.price ? ` at ${car.price}` : "";
  const exteriorPoint = "clean exterior stance";
  const cabinPoint =
    car.features.find((feature) => /touchscreen|carplay|android|cabin|interior|comfort/i.test(feature)) ??
    car.highlights.find((highlight) => /touchscreen|carplay|android|cabin|interior|comfort/i.test(highlight)) ??
    "comfortable cabin";
  const cta =
    plan.language === "hi"
      ? "Details dekhiye aur test drive book kijiye."
      : plan.language === "hinglish"
        ? "Details dekho, test drive book karo."
        : "View details and book a test drive.";

  if (plan.language === "hi") {
    if (scene.type === "hook" || scene.type === "cover") return `${name}${price}.`;
    if (scene.type === "interior") return `${cabinPoint} cabin highlight hai.`;
    if (scene.type === "cta" || scene.type === "end_card") return cta;
    return `${exteriorPoint} clearly dikhta hai.`;
  }

  if (plan.language === "hinglish") {
    if (scene.type === "hook" || scene.type === "cover") return `${name}${price}.`;
    if (scene.type === "interior") return `${cabinPoint} cabin highlight hai.`;
    if (scene.type === "cta" || scene.type === "end_card") return cta;
    return `${exteriorPoint} clearly visible hai.`;
  }

  if (scene.type === "hook" || scene.type === "cover") return `${name}${price}.`;
  if (scene.type === "interior") return `${cabinPoint} in the cabin.`;
  if (scene.type === "cta" || scene.type === "end_card") return cta;
  if (scene.type === "feature" || scene.type === "proof") return `${exteriorPoint} detail, cleanly shown.`;
  return `${exteriorPoint}, clean proportions.`;
}

function shortenToBudget(value: string, budget: number) {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length <= budget) return value;
  const shortened = stripDanglingPrice(words.slice(0, budget).join(" "));
  return ensureSentence(shortened || words.slice(0, Math.max(1, budget - 2)).join(" "));
}

function stripDanglingPrice(value: string) {
  return value
    .replace(/[.!?]+$/g, "")
    .replace(/\s+(?:at|for)\s+(?:rs\.?|inr|\u20b9)\s*[\d.,]*$/i, "")
    .replace(/\s+(?:at|for)\s+(?:rs\.?|inr|\u20b9)?$/i, "")
    .replace(/\s+(?:at|for)$/i, "")
    .trim();
}

function ensureSentence(value: string) {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return "View the verified car details.";
  return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function sceneWordBudget(plan: ReelPlan, scene: ReelPlan["scenes"][number]) {
  if (scene.type === "cta" || scene.type === "end_card") return plan.targetDurationSec <= 10 ? 7 : 9;
  if (scene.type === "hook" || scene.type === "cover") return plan.targetDurationSec <= 10 ? 7 : 8;
  if (plan.targetDurationSec <= 10) return 5;
  if (plan.targetDurationSec <= 15) return 7;
  return 10;
}
