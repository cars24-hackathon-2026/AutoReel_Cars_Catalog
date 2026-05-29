import { readFile } from "node:fs/promises";
import OpenAI from "openai";
import sharp from "sharp";
import type { GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";
import { CURATION_SYSTEM_PROMPT } from "./prompts/curation.js";
import { parseOrRepairOpenAiPlan } from "./planRepair.js";
import { fitPlanTextWithOpenAi } from "./textFit.js";

export type OpenAiConfig = {
  apiKey?: string;
  curationModel?: string;
  imageModel?: string;
};

export function hasUsableOpenAiKey(apiKey?: string) {
  return Boolean(apiKey && apiKey !== "replace_me");
}

export type ManualVehicleExtraction = {
  make?: string;
  model?: string;
  variant?: string;
  year?: number;
  price?: string;
  city?: string;
  fuel?: string;
  transmission?: string;
  odometerKm?: number;
  ownerCount?: number;
  color?: string;
  highlights?: string[];
  features?: string[];
  imperfections?: string[];
};

export async function extractManualVehicleWithOpenAi(input: {
  apiKey?: string;
  model?: string;
  text: string;
}): Promise<ManualVehicleExtraction> {
  if (!hasUsableOpenAiKey(input.apiKey)) {
    throw new Error("OpenAI API key is missing.");
  }
  const client = new OpenAI({ apiKey: input.apiKey });
  const response = await client.responses.create({
    model: input.model || "gpt-4o-2024-08-06",
    input: [
      {
        role: "system",
        content: [
          {
            type: "input_text",
            text:
              "Extract used-car listing details from messy user text or document text. Return strict JSON only. Include only fields supported by this schema: make, model, variant, year, price, city, fuel, transmission, odometerKm, ownerCount, color, highlights, features, imperfections. Do not invent values. Use concise strings and numeric years/kilometers."
          }
        ]
      },
      {
        role: "user",
        content: [{ type: "input_text", text: input.text.slice(0, 30000) }]
      }
    ],
    text: {
      format: {
        type: "json_object"
      }
    }
  } as never);
  const text = extractResponseText(response);
  if (!text) throw new Error("OpenAI returned an empty extraction response.");
  return sanitizeManualExtraction(JSON.parse(text));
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
  const attachedImages = input.images.slice(0, 12);
  const imageInputs = await Promise.all(attachedImages.map(toOpenAiImageInput));
  const payload = {
    requestId: input.requestId,
    car: input.car,
    catalogCdpHighlights: input.catalogHighlights ?? input.car.highlights,
    userIntent: input.options.naturalLanguageIntent,
    options: input.options,
    selectedVoice: input.selectedVoice,
    images: input.images.map(({ localPath: _localPath, ...image }) => image),
    attachedVisionOrder: attachedImages.map((image, index) => ({
      attachmentIndex: index + 1,
      imageId: image.id,
      roleHint: image.roleHint,
      source: image.source
    })),
    rejectedImages: input.rejectedImages.map((image) => ({
      imageId: image.id,
      url: image.url,
      reason: image.rejectionReason ?? "pre-validation"
    })),
    schemaContract:
      "Return a complete ReelPlan JSON object, not shorthand. Use imageId values exactly from images/attachedVisionOrder. sellingPoints MUST be objects {label,source,confidence,evidence}. scenes MUST include sceneId, order, type, imageId, imageUrl, imageRole, startSec, endSec, durationSec, voiceoverText, subtitleText, overlayText, safeTextRegion, motion, transition, assetStrategy. subtitles MUST be objects {index,startSec,endSec,text}. renderDirectives MUST include aspectRatio,width,height,fps,avoidCropSubject,backgroundStrategy. Voiceover text for each scene must describe the selected image role. If imageRole is dashboard/cabin, talk about interior only. If imageRole is exterior/front/side/rear, talk about exterior, stance, price, or CTA only. Do not mention vehicle color or body type unless visually verified in the attached image for that scene; use neutral exterior wording when uncertain."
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
  const text = extractResponseText(response);
  if (!text) throw new Error("OpenAI returned an empty curation response.");
  const plan = parseOrRepairOpenAiPlan({
    raw: JSON.parse(text),
    requestId: input.requestId,
    car: input.car,
    images: input.images,
    rejectedImages: input.rejectedImages,
    options: input.options,
    selectedVoice: input.selectedVoice
  });
  return fitPlanTextWithOpenAi({
    client,
    model: input.config.curationModel || "gpt-4o-2024-08-06",
    plan,
    car: input.car,
    options: input.options
  });
}

function sanitizeManualExtraction(value: unknown): ManualVehicleExtraction {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    make: stringValue(raw.make),
    model: stringValue(raw.model),
    variant: stringValue(raw.variant),
    year: numberValue(raw.year),
    price: stringValue(raw.price),
    city: stringValue(raw.city),
    fuel: stringValue(raw.fuel),
    transmission: stringValue(raw.transmission),
    odometerKm: numberValue(raw.odometerKm),
    ownerCount: numberValue(raw.ownerCount),
    color: stringValue(raw.color),
    highlights: stringList(raw.highlights),
    features: stringList(raw.features),
    imperfections: stringList(raw.imperfections)
  };
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberValue(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value === "string") {
    const number = Number(value.replace(/[^\d.]/g, ""));
    if (Number.isFinite(number) && number > 0) return Math.round(number);
  }
  return undefined;
}

function stringList(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const list = value.map(stringValue).filter((item): item is string => Boolean(item)).slice(0, 8);
  return list.length ? list : undefined;
}

export function extractResponseText(response: unknown): string | undefined {
  const direct = (response as { output_text?: unknown }).output_text;
  if (typeof direct === "string" && direct.trim()) return direct;
  const output = (response as { output?: unknown }).output;
  if (Array.isArray(output)) {
    const chunks: string[] = [];
    for (const item of output) {
      const content = (item as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const part of content) {
        const text = (part as { text?: unknown; type?: unknown }).text;
        if (typeof text === "string" && text.trim()) chunks.push(text);
      }
    }
    const joined = chunks.join("\n").trim();
    if (joined) return joined;
  }
  return undefined;
}

async function toOpenAiImageInput(image: NormalizedImage) {
  return {
    type: "input_image",
    image_url: await getOpenAiImageUrl(image)
  };
}

async function getOpenAiImageUrl(image: NormalizedImage): Promise<string> {
  if (image.url.startsWith("data:image/")) return image.url;
  if (image.localPath) return localImageToDataUrl(image.localPath);
  if (/^https:\/\//i.test(image.url)) return image.url;
  if (/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(image.url)) {
    throw new Error("Localhost image URL reached OpenAI curation without a localPath fallback.");
  }
  return image.url;
}

async function localImageToDataUrl(localPath: string): Promise<string> {
  const original = await readFile(localPath);
  const png = await sharp(original, { failOn: "none" })
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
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
