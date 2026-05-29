import OpenAI from "openai";
import type { GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";
import { ReelPlanSchema } from "@cars24/shared";
import { CURATION_SYSTEM_PROMPT } from "./prompts/curation.js";

export type OpenAiConfig = {
  apiKey?: string;
  curationModel?: string;
  imageModel?: string;
};

export function hasUsableOpenAiKey(apiKey?: string) {
  return Boolean(apiKey && apiKey !== "replace_me");
}

export async function createOpenAiReelPlan(input: {
  config: OpenAiConfig;
  requestId: string;
  car: NormalizedCar;
  images: NormalizedImage[];
  rejectedImages: NormalizedImage[];
  options: GenerateOptions;
  selectedVoice: ReelPlan["selectedVoice"];
  catalogHighlights?: string[];
}): Promise<ReelPlan> {
  if (!hasUsableOpenAiKey(input.config.apiKey)) {
    throw new Error("OpenAI API key is missing.");
  }
  const client = new OpenAI({ apiKey: input.config.apiKey });
  const imageInputs = input.images.slice(0, 12).map((image) => ({
    type: "input_image",
    image_url: image.url
  }));
  const payload = {
    requestId: input.requestId,
    car: input.car,
    catalogCdpHighlights: input.catalogHighlights ?? input.car.highlights,
    userIntent: input.options.naturalLanguageIntent,
    options: input.options,
    selectedVoice: input.selectedVoice,
    images: input.images.map(({ localPath: _localPath, ...image }) => image),
    rejectedImages: input.rejectedImages.map((image) => ({
      imageId: image.id,
      url: image.url,
      reason: image.rejectionReason ?? "pre-validation"
    })),
    schemaContract:
      "Return a ReelPlan JSON object with requestId, car, reelMode, language, targetDurationSec, actualPlannedDurationSec, selectedVoice, sellingPoints, rejectedImages, scenes, fullVoiceoverText, subtitles, renderDirectives and warnings. Use exact enum values from the prompt."
  };
  const response = await client.responses.create({
    model: input.config.curationModel || "gpt-4o-2024-08-06",
    input: [
      {
        role: "system",
        content: [{ type: "input_text", text: CURATION_SYSTEM_PROMPT }]
      },
      {
        role: "user",
        content: [
          { type: "input_text", text: JSON.stringify(payload) },
          ...imageInputs
        ]
      }
    ],
    text: {
      format: {
        type: "json_object"
      }
    }
  } as never);
  const text = (response as { output_text?: string }).output_text;
  if (!text) throw new Error("OpenAI returned an empty curation response.");
  return ReelPlanSchema.parse(JSON.parse(text));
}

export async function generateReferenceLockedImageAsset(): Promise<
  | { ok: true; dataUrl: string }
  | { ok: false; reason: string }
> {
  return {
    ok: false,
    reason:
      "Reference-locked image generation is wired as an optional real-AI extension; renderer conservatively uses original images unless a QA-passed asset is produced."
  };
}
