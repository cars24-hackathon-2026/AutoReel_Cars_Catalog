import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import OpenAI from "openai";
import { toFile } from "openai/uploads";
import sharp from "sharp";
import type { ApiWarning, GenerateOptions, NormalizedImage, ReelPlan } from "@cars24/shared";
import { buildImageAssetPrompt } from "./prompts/imageAsset.js";
import { IMAGE_QA_PROMPT } from "./prompts/imageQa.js";
import { extractResponseText, hasUsableOpenAiKey } from "./openaiClient.js";

export async function prepareAiImageAssets(input: {
  plan: ReelPlan;
  images: NormalizedImage[];
  options: GenerateOptions;
  config: {
    enableAiImageAssets: boolean;
    apiKey?: string;
    imageModel?: string;
    qaModel?: string;
  };
  outputDir: string;
}): Promise<{ plan: ReelPlan; images: NormalizedImage[]; warnings: ApiWarning[] }> {
  if (input.options.imageAssetMode === "original_only") {
    return { plan: downgradeAssetStrategies(input.plan), images: input.images, warnings: [] };
  }

  if (!input.config.enableAiImageAssets) {
    const warning = makeWarning("AI_IMAGE_ASSETS_DISABLED", "AI image assets are disabled; original images were used.");
    return {
      plan: withWarnings(downgradeAssetStrategies(input.plan), [warning]),
      images: input.images,
      warnings: [warning]
    };
  }

  if (!hasUsableOpenAiKey(input.config.apiKey)) {
    const warning = makeWarning("AI_IMAGE_ASSETS_KEY_MISSING", "OpenAI image key is missing; original images were used.");
    return {
      plan: withWarnings(downgradeAssetStrategies(input.plan), [warning]),
      images: input.images,
      warnings: [warning]
    };
  }

  const client = new OpenAI({ apiKey: input.config.apiKey });
  const imageMap = new Map(input.images.map((image) => [image.id, image]));
  const assetDir = join(input.outputDir, "assets");
  await mkdir(assetDir, { recursive: true });

  const warnings: ApiWarning[] = [];
  const generatedImages: NormalizedImage[] = [];
  let scenes = input.plan.scenes;

  for (const scene of selectAssetScenes(input.plan, input.options)) {
    const source = imageMap.get(scene.imageId);
    if (!source) {
      warnings.push(makeWarning("AI_IMAGE_ASSET_SOURCE_MISSING", `No source image found for ${scene.sceneId}; original scene used.`));
      continue;
    }

    try {
      const originalPng = await imageToPngBuffer(source);
      const originalDataUrl = `data:image/png;base64,${originalPng.toString("base64")}`;
      const prompt = buildImageAssetPrompt({
        safeRegion: JSON.stringify(scene.safeTextRegion),
        vehicleSummary: vehicleSummary(input.plan),
        reelMode: input.plan.reelMode,
        overlayText: scene.overlayText
      });
      const generatedDataUrl = await generateReferenceLockedImageAsset({
        client,
        model: input.config.imageModel || "gpt-image-1",
        prompt,
        originalPng
      });
      const qa = await qaGeneratedAsset({
        client,
        model: input.config.qaModel || "gpt-4o-2024-08-06",
        originalDataUrl,
        generatedDataUrl
      });
      if (!qa.approved) {
        warnings.push(
          makeWarning(
            "AI_IMAGE_ASSET_QA_REJECTED",
            `${scene.sceneId} image card was rejected by QA: ${qa.reasons.join("; ") || "faithfulness check failed"}.`
          )
        );
        continue;
      }

      const outputPath = join(assetDir, `${scene.sceneId}-openai.png`);
      const png = Buffer.from(generatedDataUrl.split(",", 2)[1] ?? "", "base64");
      await writeFile(outputPath, await sharp(png, { failOn: "none" }).resize(1080, 1920, { fit: "cover" }).png().toBuffer());
      const imageId = `generated-${scene.sceneId}`;
      const generatedImage: NormalizedImage = {
        id: imageId,
        url: `generated://${scene.sceneId}`,
        localPath: outputPath,
        width: 1080,
        height: 1920,
        source: "generated",
        index: input.images.length + generatedImages.length,
        roleHint: `OpenAI reference-locked scene card for ${scene.type}`,
        status: "validated",
        visionTags: ["openai-generated", "reference-locked", "qa-approved"]
      };
      generatedImages.push(generatedImage);
      scenes = scenes.map((candidate) =>
        candidate.sceneId === scene.sceneId
          ? {
              ...candidate,
              imageId,
              imageUrl: generatedImage.url,
              imageRole: generatedImage.roleHint ?? candidate.imageRole,
              assetStrategy:
                candidate.type === "hook" || candidate.type === "cover"
                  ? "generated_cover"
                  : candidate.type === "cta" || candidate.type === "end_card"
                    ? "generated_end_card"
                    : "ai_enhanced_reference_locked"
            }
          : candidate
      );
    } catch (error) {
      warnings.push(
        makeWarning(
          "AI_IMAGE_ASSET_FALLBACK",
          `${scene.sceneId} image card failed, so the original image was used: ${summarize(error)}`
        )
      );
    }
  }

  if (!generatedImages.length) {
    return {
      plan: withWarnings(downgradeAssetStrategies(input.plan), warnings),
      images: input.images,
      warnings
    };
  }

  const generated = makeWarning(
    "AI_IMAGE_ASSET_GENERATED",
    `${generatedImages.length} OpenAI reference-locked image card${generatedImages.length === 1 ? "" : "s"} generated and QA-approved.`
  );
  warnings.push(generated);

  return {
    plan: withWarnings({ ...input.plan, scenes }, warnings),
    images: [...input.images, ...generatedImages],
    warnings
  };
}

async function generateReferenceLockedImageAsset(input: {
  client: OpenAI;
  model: string;
  prompt: string;
  originalPng: Buffer;
}) {
  const file = await toFile(input.originalPng, "reference.png", { type: "image/png" });
  const result = await input.client.images.edit({
    model: input.model,
    image: file,
    prompt: input.prompt,
    n: 1,
    size: "1024x1536"
  } as never);
  const b64 = (result as { data?: Array<{ b64_json?: string }> }).data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI image edit returned no image data.");
  return `data:image/png;base64,${b64}`;
}

async function qaGeneratedAsset(input: {
  client: OpenAI;
  model: string;
  originalDataUrl: string;
  generatedDataUrl: string;
}): Promise<{ approved: boolean; reasons: string[] }> {
  const response = await input.client.responses.create({
    model: input.model,
    input: [
      {
        role: "system",
        content: [{ type: "input_text", text: IMAGE_QA_PROMPT }]
      },
      {
        role: "user",
        content: [
          { type: "input_text", text: "Compare the original reference image first, then the generated scene card." },
          { type: "input_image", image_url: input.originalDataUrl },
          { type: "input_image", image_url: input.generatedDataUrl }
        ]
      }
    ],
    text: { format: { type: "json_object" } }
  } as never);
  const text = extractResponseText(response);
  if (!text) return { approved: false, reasons: ["OpenAI QA returned an empty response"] };
  const parsed = JSON.parse(text) as {
    approved?: boolean;
    reasons?: string[];
    colorSame?: boolean;
    bodyTypeSame?: boolean;
    carUncropped?: boolean;
    noHallucinatedFeatures?: boolean;
    sharpEnough?: boolean;
    safeTextSpace?: boolean;
  };
  const required =
    parsed.approved &&
    parsed.colorSame &&
    parsed.bodyTypeSame &&
    parsed.carUncropped &&
    parsed.noHallucinatedFeatures &&
    parsed.sharpEnough &&
    parsed.safeTextSpace;
  return {
    approved: Boolean(required),
    reasons: parsed.reasons ?? []
  };
}

function selectAssetScenes(plan: ReelPlan, options: GenerateOptions) {
  if (options.imageAssetMode === "ai_enhanced_scene_cards") return plan.scenes.slice(0, 5);
  const preferred = plan.scenes.filter((scene) => scene.assetStrategy !== "original");
  if (preferred.length) return preferred.slice(0, 3);
  return [plan.scenes[0], plan.scenes.at(-1)].filter(Boolean).slice(0, 2) as ReelPlan["scenes"];
}

async function imageToPngBuffer(image: NormalizedImage) {
  const buffer = await loadImageBuffer(image);
  return sharp(buffer, { failOn: "none", animated: false })
    .resize({ width: 1536, height: 1536, fit: "inside", withoutEnlargement: false })
    .png()
    .toBuffer();
}

async function loadImageBuffer(image: NormalizedImage): Promise<Buffer> {
  if (image.localPath) return readFile(image.localPath);
  if (image.url.startsWith("data:")) return Buffer.from(image.url.split(",", 2)[1] ?? "", "base64");
  if (image.url.startsWith("http")) {
    const response = await fetch(preferHighResolutionUrl(image.url), { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`source image download returned HTTP ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  }
  throw new Error("source image is not readable");
}

function downgradeAssetStrategies(plan: ReelPlan): ReelPlan {
  return {
    ...plan,
    scenes: plan.scenes.map((scene) => ({ ...scene, assetStrategy: "original" as const }))
  };
}

function withWarnings(plan: ReelPlan, warnings: ApiWarning[]): ReelPlan {
  return {
    ...plan,
    warnings: [...plan.warnings, ...warnings]
  };
}

function makeWarning(code: string, message: string): ApiWarning {
  return { code, message, recoverable: true };
}

function vehicleSummary(plan: ReelPlan) {
  const car = plan.car;
  return [
    car.year,
    car.make,
    car.model,
    car.variant,
    car.color ? `${car.color} color` : "",
    car.fuel,
    car.transmission,
    car.price
  ]
    .filter(Boolean)
    .join(", ");
}

function preferHighResolutionUrl(value: string) {
  try {
    const url = new URL(value);
    if (/cars24\.com/i.test(url.hostname)) {
      if (url.searchParams.has("w") || url.searchParams.has("width")) {
        url.searchParams.set("w", "1400");
        url.searchParams.delete("width");
      }
      if (url.searchParams.has("h") || url.searchParams.has("height")) {
        url.searchParams.set("h", "900");
        url.searchParams.delete("height");
      }
    }
    return url.href;
  } catch {
    return value;
  }
}

function summarize(error: unknown) {
  const message = error instanceof Error ? error.message : "unknown error";
  return message.length > 180 ? `${message.slice(0, 180)}...` : message;
}
