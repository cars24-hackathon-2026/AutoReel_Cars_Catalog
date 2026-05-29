import OpenAI from "openai";
import { z } from "zod";
import type { GenerateOptions, NormalizedCar, ReelPlan } from "@cars24/shared";

const MAX_TITLE_CHARS = 24;
const MAX_TITLE_WORDS = 4;
const MAX_BODY_CHARS = 46;
const MAX_BODY_WORDS = 7;
const MAX_BADGE_CHARS = 16;
const MAX_BADGE_WORDS = 3;
const MAX_SELLING_POINT_CHARS = 34;
const MAX_SELLING_POINT_WORDS = 5;

const TextFitResponseSchema = z.object({
  sellingPoints: z
    .array(
      z.object({
        index: z.number().int().nonnegative(),
        label: z.string()
      })
    )
    .default([]),
  scenes: z
    .array(
      z.object({
        sceneId: z.string(),
        badge: z.string().optional(),
        title: z.string(),
        body: z.string().optional()
      })
    )
    .default([])
});

type TextFitResponse = z.infer<typeof TextFitResponseSchema>;

export async function fitPlanTextWithOpenAi(input: {
  client: OpenAI;
  model: string;
  plan: ReelPlan;
  car: NormalizedCar;
  options: GenerateOptions;
}): Promise<ReelPlan> {
  const guarded = applyDisplayTextGuardrails(input.plan);
  try {
    const response = await input.client.responses.create({
      model: input.model,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text:
                "You are a Cars24 short-video copy editor. Rewrite only on-image text so it is short, readable, and evidence-backed. Do not change narration timing. Do not invent features. Do not mention car color or body type unless metadata or scene evidence makes it certain. Return JSON only."
            }
          ]
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: JSON.stringify({
                task:
                  "Streamline scraped/listing features and scene display text for a vertical reel. Keep text within strict visual budgets.",
                limits: {
                  sceneTitle: { maxChars: MAX_TITLE_CHARS, maxWords: MAX_TITLE_WORDS },
                  sceneBody: { maxChars: MAX_BODY_CHARS, maxWords: MAX_BODY_WORDS },
                  badge: { maxChars: MAX_BADGE_CHARS, maxWords: MAX_BADGE_WORDS },
                  sellingPointLabel: {
                    maxChars: MAX_SELLING_POINT_CHARS,
                    maxWords: MAX_SELLING_POINT_WORDS
                  }
                },
                car: {
                  id: input.car.id,
                  source: input.car.source,
                  make: input.car.make,
                  model: input.car.model,
                  variant: input.car.variant,
                  year: input.car.year,
                  price: input.car.price,
                  city: input.car.city,
                  fuel: input.car.fuel,
                  transmission: input.car.transmission,
                  odometerKm: input.car.odometerKm,
                  ownerCount: input.car.ownerCount,
                  highlights: input.car.highlights,
                  features: input.car.features,
                  trustSignals: input.car.trustSignals
                },
                userIntent: input.options.naturalLanguageIntent,
                sellingPoints: guarded.sellingPoints.map((point, index) => ({
                  index,
                  label: point.label,
                  source: point.source,
                  evidence: point.evidence
                })),
                scenes: guarded.scenes.map((scene) => ({
                  sceneId: scene.sceneId,
                  type: scene.type,
                  imageRole: scene.imageRole,
                  voiceoverText: scene.voiceoverText,
                  currentOverlayText: scene.overlayText,
                  currentVisualText: scene.visualText
                })),
                outputShape: {
                  sellingPoints: [{ index: 0, label: "short feature label" }],
                  scenes: [{ sceneId: "scene-1", badge: "optional", title: "short title", body: "optional short body" }]
                }
              })
            }
          ]
        }
      ],
      text: { format: { type: "json_object" } }
    } as never);
    const text = extractResponseText(response);
    if (!text) throw new Error("empty text-fit response");
    const parsed = TextFitResponseSchema.parse(JSON.parse(text));
    return applyTextFitResponse(guarded, parsed);
  } catch (error) {
    return {
      ...guarded,
      warnings: [
        ...guarded.warnings,
        {
          code: "OPENAI_TEXT_FIT_FALLBACK",
          message: `OpenAI display-copy fit failed; deterministic text limits were used. ${summarizeError(error)}`,
          recoverable: true
        }
      ]
    };
  }
}

export function applyDisplayTextGuardrails(plan: ReelPlan): ReelPlan {
  const scenes = plan.scenes.map((scene) => {
    const visualText = {
      badge: fitDisplayLine(scene.visualText?.badge ?? badgeForScene(scene.type), MAX_BADGE_CHARS, MAX_BADGE_WORDS),
      title: fitDisplayLine(scene.visualText?.title ?? scene.overlayText, MAX_TITLE_CHARS, MAX_TITLE_WORDS),
      body: fitDisplayLine(scene.visualText?.body ?? scene.voiceoverText, MAX_BODY_CHARS, MAX_BODY_WORDS)
    };
    return {
      ...scene,
      overlayText: visualText.title || scene.overlayText,
      visualText
    };
  });
  const sellingPoints = plan.sellingPoints.map((point) => ({
    ...point,
    label: fitDisplayLine(point.label, MAX_SELLING_POINT_CHARS, MAX_SELLING_POINT_WORDS)
  }));
  return { ...plan, scenes, sellingPoints };
}

function applyTextFitResponse(plan: ReelPlan, response: TextFitResponse): ReelPlan {
  const labels = new Map(response.sellingPoints.map((point) => [point.index, point.label]));
  const fittedScenes = new Map(response.scenes.map((scene) => [scene.sceneId, scene]));
  const sellingPoints = plan.sellingPoints.map((point, index) => ({
    ...point,
    label: fitDisplayLine(labels.get(index) ?? point.label, MAX_SELLING_POINT_CHARS, MAX_SELLING_POINT_WORDS)
  }));
  const scenes = plan.scenes.map((scene) => {
    const fitted = fittedScenes.get(scene.sceneId);
    const visualText = {
      badge: fitDisplayLine(fitted?.badge ?? scene.visualText?.badge ?? badgeForScene(scene.type), MAX_BADGE_CHARS, MAX_BADGE_WORDS),
      title: fitDisplayLine(fitted?.title ?? scene.visualText?.title ?? scene.overlayText, MAX_TITLE_CHARS, MAX_TITLE_WORDS),
      body: fitDisplayLine(fitted?.body ?? scene.visualText?.body ?? scene.voiceoverText, MAX_BODY_CHARS, MAX_BODY_WORDS)
    };
    return {
      ...scene,
      overlayText: visualText.title,
      visualText
    };
  });
  return {
    ...plan,
    sellingPoints,
    scenes,
    warnings: [
      ...plan.warnings,
      {
        code: "OPENAI_TEXT_FIT",
        message: "OpenAI streamlined on-image feature copy to strict display budgets.",
        recoverable: true
      }
    ]
  };
}

function fitDisplayLine(value: string, maxChars: number, maxWords: number) {
  const cleaned = sanitizeDisplayClaim(value);
  const words = cleaned.split(/\s+/).filter(Boolean);
  let output = words.slice(0, maxWords).join(" ");
  while (output.length > maxChars && output.includes(" ")) {
    output = output.split(/\s+/).slice(0, -1).join(" ");
  }
  if (output.length > maxChars) output = output.slice(0, maxChars).trim();
  return stripDanglingPrice(output) || "Verified detail";
}

function sanitizeDisplayClaim(value: string) {
  return stripDanglingPrice(
    value
      .replace(/[{}<>]/g, " ")
      .replace(/\b(white|black|silver|grey|gray|red|blue|brown|green|beige|yellow|orange|golden|maroon)\s+(suv|sedan|hatchback|mpv|muv|car|vehicle)\s+stance\b/gi, "exterior stance")
      .replace(/\b(white|black|silver|grey|gray|red|blue|brown|green|beige|yellow|orange|golden|maroon)\s+(suv|sedan|hatchback|mpv|muv|car|vehicle)\b/gi, "car")
      .replace(/\b(white|black|silver|grey|gray|red|blue|brown|green|beige|yellow|orange|golden|maroon)\s+(stance|finish|paint|colour|color|exterior)\b/gi, "exterior")
      .replace(/\bsuv\s+stance\b/gi, "exterior stance")
      .replace(/\bcar\s+stance\b/gi, "exterior stance")
      .replace(/\bsuv\b/gi, "car")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function stripDanglingPrice(value: string) {
  return value
    .replace(/[.!?]+$/g, "")
    .replace(/\s+(?:at|for)\s+(?:rs\.?|inr)\s*[\d.,]*$/i, "")
    .replace(/\s+(?:at|for)\s+(?:rs\.?|inr)?$/i, "")
    .replace(/\s+(?:at|for)$/i, "")
    .trim();
}

function badgeForScene(type: ReelPlan["scenes"][number]["type"]) {
  if (type === "hook" || type === "cover") return "Top Pick";
  if (type === "interior") return "Cabin";
  if (type === "feature" || type === "proof") return "Feature";
  if (type === "cta" || type === "end_card") return "Next Step";
  return "AI Reel";
}

function extractResponseText(response: unknown): string | undefined {
  const direct = (response as { output_text?: unknown }).output_text;
  if (typeof direct === "string" && direct.trim()) return direct;
  const output = (response as { output?: unknown }).output;
  if (!Array.isArray(output)) return undefined;
  const chunks: string[] = [];
  for (const item of output) {
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      const text = (part as { text?: unknown }).text;
      if (typeof text === "string" && text.trim()) chunks.push(text);
    }
  }
  return chunks.join("\n").trim() || undefined;
}

function summarizeError(error: unknown) {
  if (!(error instanceof Error)) return "";
  return error.message.replace(/sk-[A-Za-z0-9_-]+/g, "sk-redacted").slice(0, 180);
}
