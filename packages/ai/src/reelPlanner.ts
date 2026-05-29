import type { ApiWarning, GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";
import { createMockReelPlan } from "./mockAi.js";
import { createOpenAiReelPlan, hasUsableOpenAiKey } from "./openaiClient.js";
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
      return createMockReelPlan({
        requestId: input.requestId,
        car: input.car,
        images: input.images,
        rejectedImages: input.rejectedImages,
        options: input.options,
        voiceLibraryJson: input.config.elevenLabsVoiceLibraryJson,
        fallbackVoiceId: input.config.elevenLabsVoiceId,
        warnings: [warning],
        localMockAi: false
      });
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
  return createMockReelPlan({
    requestId: input.requestId,
    car: input.car,
    images: input.images,
    rejectedImages: input.rejectedImages,
    options: input.options,
    voiceLibraryJson: input.config.elevenLabsVoiceLibraryJson,
    fallbackVoiceId: input.config.elevenLabsVoiceId,
    warnings,
    localMockAi: input.config.localMockAi
  });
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
    const words = scene.voiceoverText.split(/\s+/).filter(Boolean);
    const shortened = words.length > 11 ? `${words.slice(0, 11).join(" ")}.` : scene.voiceoverText;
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
