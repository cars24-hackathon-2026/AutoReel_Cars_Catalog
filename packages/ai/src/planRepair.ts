import type { ApiWarning, GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";
import { ReelPlanSchema } from "@cars24/shared";
import { inferLanguage } from "./voiceSelection.js";

const sceneTypes = new Set<ReelPlan["scenes"][number]["type"]>([
  "hook",
  "cover",
  "exterior",
  "interior",
  "feature",
  "proof",
  "lifestyle",
  "cta",
  "end_card"
]);

const transitions = new Set<ReelPlan["scenes"][number]["transition"]>([
  "cut",
  "crossfade",
  "slide",
  "whip",
  "flash"
]);

const assetStrategies = new Set<ReelPlan["scenes"][number]["assetStrategy"]>([
  "original",
  "ai_enhanced_reference_locked",
  "generated_cover",
  "generated_end_card"
]);

export function parseOrRepairOpenAiPlan(input: {
  raw: unknown;
  requestId: string;
  car: NormalizedCar;
  images: NormalizedImage[];
  rejectedImages: NormalizedImage[];
  options: GenerateOptions;
  selectedVoice: ReelPlan["selectedVoice"];
}): ReelPlan {
  const direct = ReelPlanSchema.safeParse(input.raw);
  if (direct.success) return direct.data;

  const raw = asRecord(input.raw);
  const language = normalizeLanguage(raw.language, input.options.language, input.options.naturalLanguageIntent);
  const reelMode = normalizeReelMode(raw.reelMode ?? raw.mode ?? raw.style, input.options.reelMode);
  const imagePool = input.images.filter((image) => image.status === "validated");
  const rawScenes = Array.isArray(raw.scenes) && raw.scenes.length ? raw.scenes : [];
  const sceneCount = clampSceneCount(rawScenes.length || countForDuration(input.options.durationSec), input.options.durationSec);
  const chosenImages = chooseImages(imagePool, sceneCount);
  const sellingPoints = repairSellingPoints(raw.sellingPoints, input.car);
  const scenes = repairScenes({
    rawScenes,
    count: sceneCount,
    images: chosenImages,
    car: input.car,
    options: input.options,
    sellingPoints,
    language
  });
  const subtitles = scenes.map((scene, index) => ({
    index: index + 1,
    startSec: scene.startSec,
    endSec: scene.endSec,
    text: scene.subtitleText
  }));
  const warnings = repairWarnings(raw.warnings);
  warnings.push({
    code: "OPENAI_PLAN_REPAIRED",
    message: "OpenAI returned shorthand JSON; it was normalized to the strict renderer schema.",
    recoverable: true
  });

  const plan: ReelPlan = {
    requestId: stringValue(raw.requestId, input.requestId),
    car: input.car,
    reelMode,
    language,
    targetDurationSec: input.options.durationSec,
    actualPlannedDurationSec: round(scenes.at(-1)?.endSec ?? input.options.durationSec),
    selectedVoice: repairVoice(raw.selectedVoice, input.selectedVoice, language),
    sellingPoints,
    rejectedImages: input.rejectedImages.map((image) => ({
      imageId: image.id,
      url: image.url,
      reason: image.rejectionReason ?? "Rejected before planning"
    })),
    scenes,
    fullVoiceoverText: scenes.map((scene) => scene.voiceoverText).join(" "),
    subtitles,
    renderDirectives: {
      aspectRatio: input.options.aspectRatio,
      width: input.options.aspectRatio === "9:16" ? 1080 : 1080,
      height: input.options.aspectRatio === "9:16" ? 1920 : 1080,
      fps: 30,
      avoidCropSubject: true,
      backgroundStrategy: "blurred_fill"
    },
    warnings
  };

  return ReelPlanSchema.parse(plan);
}

function repairSellingPoints(rawSellingPoints: unknown, car: NormalizedCar): ReelPlan["sellingPoints"] {
  const rawItems = Array.isArray(rawSellingPoints) ? rawSellingPoints : [];
  const repaired = rawItems
    .map((item, index) => {
      if (typeof item === "string") {
        return {
          label: item,
          source: sourceForCar(car),
          confidence: 0.82,
          evidence: "OpenAI curation output"
        } satisfies ReelPlan["sellingPoints"][number];
      }
      const object = asRecord(item);
      const label = stringValue(object.label ?? object.title ?? object.point ?? object.text, "");
      if (!label) return undefined;
      return {
        label,
        source: normalizeSellingPointSource(object.source, sourceForCar(car)),
        confidence: numberValue(object.confidence, 0.82, 0, 1),
        evidence: stringValue(object.evidence ?? object.reason ?? object.sourceText, "OpenAI curation output")
      } satisfies ReelPlan["sellingPoints"][number];
    })
    .filter(Boolean) as ReelPlan["sellingPoints"];

  const metadataFallbacks = [
    [car.year, car.make, car.model, car.variant].filter(Boolean).join(" "),
    car.transmission ? `${car.transmission} convenience` : "",
    car.odometerKm ? `${Math.round(car.odometerKm / 1000)}k km driven` : "",
    car.highlights[0] ?? ""
  ].filter(Boolean);

  for (const label of metadataFallbacks) {
    if (repaired.length >= 5) break;
    if (repaired.some((point) => point.label.toLowerCase() === label.toLowerCase())) continue;
    repaired.push({
      label,
      source: "metadata",
      confidence: 0.86,
      evidence: "Vehicle metadata"
    });
  }

  return repaired.slice(0, 5);
}

function repairScenes(input: {
  rawScenes: unknown[];
  count: number;
  images: NormalizedImage[];
  car: NormalizedCar;
  options: GenerateOptions;
  sellingPoints: ReelPlan["sellingPoints"];
  language: ReelPlan["language"];
}): ReelPlan["scenes"] {
  const sceneDuration = input.options.durationSec / input.count;
  let cursor = 0;
  return Array.from({ length: input.count }, (_, index) => {
    const raw = input.rawScenes[index];
    const object = asRecord(raw);
    const initialImage = pickImage(object, input.images, index);
    const type = normalizeSceneType(object.type ?? object.sceneType ?? object.kind, initialImage, index, input.count);
    const image = type === "cta" || type === "end_card" ? pickCtaImage(input.images, initialImage) : initialImage;
    const durationSec = index === input.count - 1 ? input.options.durationSec - cursor : numberValue(object.durationSec, sceneDuration, 1.1, 8);
    const startSec = round(cursor);
    cursor += durationSec;
    const endSec = round(index === input.count - 1 ? input.options.durationSec : cursor);
    const voiceoverText = sceneText(object, raw, input.car, type, image, input.sellingPoints, index, input.language);
    const rawSubtitle = stringValue(object.subtitleText ?? object.subtitle ?? object.caption, "");
    const subtitleText =
      rawSubtitle && !isWeakSceneText(rawSubtitle, input.car, type, image)
        ? ensureSentence(sanitizeVehicleClaims(rawSubtitle))
        : voiceoverText;
    const overlayText = compactOverlay(
      isWeakSceneText(stringValue(object.overlayText ?? object.overlay ?? object.title ?? object.headline, ""), input.car, type, image)
        ? subtitleText
        : stringValue(object.overlayText ?? object.overlay ?? object.title ?? object.headline, subtitleText)
    );
    return {
      sceneId: stringValue(object.sceneId ?? object.id, `scene-${index + 1}`),
      order: numberValue(object.order, index, 0, 99),
      type,
      imageId: stringValue(object.imageId ?? object.image_id, image.id),
      imageUrl: stringValue(object.imageUrl ?? object.image_url, image.url),
      imageRole: stringValue(object.imageRole ?? object.image_role ?? object.visual ?? object.visualRole, image.roleHint ?? type),
      startSec,
      endSec,
      durationSec: round(Math.max(1, endSec - startSec)),
      voiceoverText,
      subtitleText,
      overlayText,
      safeTextRegion: repairSafeRegion(object.safeTextRegion),
      motion: repairMotion(object.motion, index),
      transition: normalizeTransition(object.transition, index),
      assetStrategy: normalizeAssetStrategy(object.assetStrategy, input.options, index, input.count)
    };
  });
}

function chooseImages(images: NormalizedImage[], count: number) {
  const safe = images.length
    ? images
    : [
        {
          id: "fallback",
          url: "generated://fallback",
          source: "generated" as const,
          index: 0,
          status: "validated" as const,
          roleHint: "fallback vehicle image"
        }
      ];
  const exterior = safe.filter((image) => /front|side|rear|exterior|diagonal/i.test(image.roleHint ?? ""));
  const interior = safe.filter((image) => /interior|dashboard|cabin/i.test(image.roleHint ?? ""));
  const detail = safe.filter((image) => /detail|wheel|headlamp|alloy|tyre|tire/i.test(image.roleHint ?? ""));
  const roof = safe.filter((image) => /roof/i.test(image.roleHint ?? ""));
  const ordered = [exterior[0], exterior[1], interior[0], detail[0], exterior[2], roof[0], ...safe].filter(
    Boolean
  ) as NormalizedImage[];
  const result: NormalizedImage[] = [];
  while (result.length < count) {
    result.push(ordered[result.length % ordered.length]!);
  }
  return result;
}

function pickImage(rawScene: Record<string, unknown>, images: NormalizedImage[], index: number) {
  const imageId = stringValue(rawScene.imageId ?? rawScene.image_id, "");
  if (imageId) {
    const byId = images.find((image) => image.id === imageId);
    if (byId) return byId;
  }
  const imageIndex = numberValue(rawScene.imageIndex ?? rawScene.image_index, Number.NaN, 0, images.length - 1);
  if (Number.isFinite(imageIndex) && images[imageIndex]) return images[imageIndex];
  const role = stringValue(rawScene.imageRole ?? rawScene.visual ?? rawScene.visualRole, "");
  if (role) {
    const byRole = images.find((image) => (image.roleHint ?? "").toLowerCase().includes(role.toLowerCase()));
    if (byRole) return byRole;
  }
  return images[index % images.length]!;
}

function pickCtaImage(images: NormalizedImage[], fallback: NormalizedImage) {
  return (
    images.find((image) => /front|side|rear|exterior/i.test(image.roleHint ?? "")) ??
    images.find((image) => !/detail|wheel|headlamp|interior|dashboard|cabin/i.test(image.roleHint ?? "")) ??
    fallback
  );
}

function sceneText(
  rawScene: Record<string, unknown>,
  raw: unknown,
  car: NormalizedCar,
  type: ReelPlan["scenes"][number]["type"],
  image: NormalizedImage,
  sellingPoints: ReelPlan["sellingPoints"],
  index: number,
  language: ReelPlan["language"]
) {
  if (type === "cta" || type === "end_card") {
    return ensureSentence(ctaText(language));
  }

  const direct = stringValue(
    rawScene.voiceoverText ??
      rawScene.voiceover ??
      rawScene.narration ??
      rawScene.script ??
      rawScene.line ??
      rawScene.text ??
      rawScene.description ??
      rawScene.caption,
    typeof raw === "string" ? raw : ""
  );
  if (direct && !isWeakSceneText(direct, car, type, image)) return ensureSentence(sanitizeVehicleClaims(direct));

  return ensureSentence(sanitizeVehicleClaims(alignedSceneCopy({ car, type, image, sellingPoints, index, language })));
}

function alignedSceneCopy(input: {
  car: NormalizedCar;
  type: ReelPlan["scenes"][number]["type"];
  image: NormalizedImage;
  sellingPoints: ReelPlan["sellingPoints"];
  index: number;
  language: ReelPlan["language"];
}) {
  const name = carName(input.car);
  const role = (input.image.roleHint ?? "").toLowerCase();
  const exteriorPoint = cleanExteriorPoint(
    firstMatch([...input.car.highlights, ...input.car.features], /stance|ground|alloy|wheel|look|style|exterior|suv/i),
    input.car
  );
  const interiorPoint =
    firstMatch(
      [...input.car.features, ...input.car.highlights],
      /carplay|android|connect|gps|touchscreen|cruise|dashboard|cabin|interior|comfort/i
    ) ??
    "the cabin layout";
  const practicalPoint =
    [
      input.car.fuel,
      input.car.transmission,
      input.car.odometerKm ? `${Math.round(input.car.odometerKm / 1000)}k km` : "",
      input.car.city
    ]
      .filter(Boolean)
      .join(", ");
  const price = input.car.price ? ` at ${input.car.price}` : "";

  if (input.language === "hinglish") {
    if (input.type === "hook") return `${name}${price} - ek quick buyer tour.`;
    if (/front|side|rear|exterior/.test(role) || input.type === "exterior") {
      return `Exterior view mein ${exteriorPoint} clearly dikhta hai.`;
    }
    if (/interior|dashboard|cabin/.test(role) || input.type === "interior") {
      return `Cabin shot ke saath ${interiorPoint} ka pitch clear hai.`;
    }
    if (/wheel|alloy|tyre|tire|headlamp/.test(role) || input.type === "feature") {
      return `${exteriorPoint} yahan clearly visible hai.`;
    }
    if (input.type === "cta" || input.type === "end_card") return "Details dekho aur test drive book karo.";
    return `${practicalPoint || exteriorPoint} daily use ke liye strong point hai.`;
  }

  if (input.language === "hi") {
    if (input.type === "hook") return `${name}${price} ka quick buyer tour dekhiye.`;
    if (/front|side|rear|exterior/.test(role) || input.type === "exterior") {
      return `Exterior view mein ${exteriorPoint} clearly dikhta hai.`;
    }
    if (/interior|dashboard|cabin/.test(role) || input.type === "interior") {
      return `Cabin view mein ${interiorPoint} highlight hota hai.`;
    }
    if (/wheel|alloy|tyre|tire|headlamp/.test(role) || input.type === "feature") {
      return `${exteriorPoint} yahan clearly visible hai.`;
    }
    if (input.type === "cta" || input.type === "end_card") return "Details dekhiye aur test drive book kijiye.";
    return `${practicalPoint || exteriorPoint} daily use ke liye practical hai.`;
  }

  if (input.type === "hook") return `${name}${price}: a quick buyer-ready look.`;
  if (/front|side|rear|exterior/.test(role) || input.type === "exterior") {
    return `This exterior view shows the ${exteriorPoint} and clean proportions.`;
  }
  if (/interior|dashboard|cabin/.test(role) || input.type === "interior") {
    return `This cabin view supports the ${interiorPoint} story.`;
  }
  if (/wheel|alloy|tyre|tire|headlamp/.test(role) || input.type === "feature") {
    return `The close-up backs up the ${exteriorPoint} highlight.`;
  }
  if (input.type === "cta" || input.type === "end_card") return ctaText(input.language);
  return `${practicalPoint || exteriorPoint} keeps this pitch practical for buyers.`;
}

function isWeakSceneText(
  value: string,
  car: NormalizedCar,
  type: ReelPlan["scenes"][number]["type"],
  image: NormalizedImage
) {
  const text = value.toLowerCase().replace(/\s+/g, " ").trim();
  const name = carName(car).toLowerCase();
  if (text.length < 18 && type !== "cta" && type !== "end_card") return true;
  if (/great things about this car|manual convenience|verified details|focus on \d+k km|conversion/i.test(text)) return true;
  if (name && text.includes(`${name} with ${name}`)) return true;
  if (/interior|dashboard|cabin/i.test(image.roleHint ?? "") && /odometer|km driven|exterior|stance/i.test(text)) return true;
  if (/front|side|rear|exterior/i.test(image.roleHint ?? "") && /dashboard|cabin|inside|km|odometer|petrol|diesel|automatic|manual/i.test(text)) {
    return true;
  }
  return false;
}

function ctaText(language: ReelPlan["language"]) {
  if (language === "hinglish") return "Details dekho aur test drive book karo.";
  if (language === "hi") return "Details dekhiye aur test drive book kijiye.";
  return "View details and book a test drive.";
}

function carName(car: NormalizedCar) {
  return [car.year, car.make, car.model].filter(Boolean).join(" ") || "this car";
}

function firstMatch(values: string[], pattern: RegExp) {
  return values.find((value) => pattern.test(value));
}

function cleanExteriorPoint(value: string | undefined, car: NormalizedCar) {
  if (!value || /\b(automatic|manual|petrol|diesel|cng|electric|hybrid|\d+k|km|owner)\b/i.test(value)) {
    return "clean exterior stance";
  }
  return sanitizeVehicleClaims(value);
}

function repairSafeRegion(raw: unknown): ReelPlan["scenes"][number]["safeTextRegion"] {
  const object = asRecord(raw);
  return {
    x: numberValue(object.x, 0.06, 0, 1),
    y: numberValue(object.y, 0.78, 0, 1),
    w: numberValue(object.w, 0.88, 0.1, 1),
    h: numberValue(object.h, 0.14, 0.08, 1),
    reason: stringValue(object.reason, "Bottom band avoids the main vehicle subject.")
  };
}

function repairMotion(raw: unknown, index: number): ReelPlan["scenes"][number]["motion"] {
  const object = asRecord(raw);
  const type = stringValue(object.type, index % 3 === 0 ? "push_in" : index % 3 === 1 ? "pan_right" : "pull_out");
  const allowed = new Set(["push_in", "pull_out", "pan_left", "pan_right", "tilt_up", "tilt_down", "static"]);
  return {
    type: allowed.has(type) ? (type as ReelPlan["scenes"][number]["motion"]["type"]) : "push_in",
    intensity: object.intensity === "medium" ? "medium" : "subtle"
  };
}

function repairVoice(
  raw: unknown,
  fallback: ReelPlan["selectedVoice"],
  language: ReelPlan["language"]
): ReelPlan["selectedVoice"] {
  const object = asRecord(raw);
  return {
    provider: object.provider === "elevenlabs" || object.provider === "mock" ? object.provider : fallback.provider,
    voiceId: stringValue(object.voiceId ?? object.voice_id, fallback.voiceId),
    label: stringValue(object.label, fallback.label),
    rationale: stringValue(object.rationale, fallback.rationale),
    language: stringValue(object.language, language)
  };
}

function repairWarnings(rawWarnings: unknown): ApiWarning[] {
  if (!Array.isArray(rawWarnings)) return [];
  return rawWarnings
    .map((warning) => {
      if (typeof warning === "string") {
        return { code: "OPENAI_WARNING", message: warning, recoverable: true };
      }
      const object = asRecord(warning);
      return {
        code: stringValue(object.code, "OPENAI_WARNING"),
        message: stringValue(object.message ?? object.text, "OpenAI returned a warning."),
        recoverable: typeof object.recoverable === "boolean" ? object.recoverable : true
      };
    })
    .slice(0, 8);
}

function normalizeLanguage(raw: unknown, requested: GenerateOptions["language"], intent: string): ReelPlan["language"] {
  const value = stringValue(raw, "").toLowerCase();
  if (value === "english") return "en";
  if (value === "hindi") return "hi";
  if (value === "hinglish" || value === "en" || value === "hi" || value === "auto") {
    return value as ReelPlan["language"];
  }
  return inferLanguage(requested, intent);
}

function normalizeReelMode(raw: unknown, fallback: GenerateOptions["reelMode"]): GenerateOptions["reelMode"] {
  const value = stringValue(raw, fallback).toLowerCase().replace(/[\s-]+/g, "_");
  const allowed = new Set<GenerateOptions["reelMode"]>([
    "product_reel",
    "car_story",
    "influencer_walkthrough",
    "lifestyle_composite",
    "premium_showroom",
    "budget_value_buyer",
    "family_practicality"
  ]);
  return allowed.has(value as GenerateOptions["reelMode"]) ? (value as GenerateOptions["reelMode"]) : fallback;
}

function normalizeSceneType(
  raw: unknown,
  image: NormalizedImage,
  index: number,
  count: number
): ReelPlan["scenes"][number]["type"] {
  const value = stringValue(raw, "").toLowerCase().replace(/[\s-]+/g, "_");
  if (sceneTypes.has(value as ReelPlan["scenes"][number]["type"])) return value as ReelPlan["scenes"][number]["type"];
  if (index === 0) return "hook";
  if (index === count - 1) return "cta";
  if (/interior|dashboard|cabin/i.test(image.roleHint ?? "")) return "interior";
  if (/wheel|headlamp|detail|roof/i.test(image.roleHint ?? "")) return "feature";
  return "exterior";
}

function normalizeTransition(raw: unknown, index: number): ReelPlan["scenes"][number]["transition"] {
  const value = stringValue(raw, index === 0 ? "cut" : "crossfade");
  return transitions.has(value as ReelPlan["scenes"][number]["transition"])
    ? (value as ReelPlan["scenes"][number]["transition"])
    : index === 0
      ? "cut"
      : "crossfade";
}

function normalizeAssetStrategy(
  raw: unknown,
  options: GenerateOptions,
  index: number,
  count: number
): ReelPlan["scenes"][number]["assetStrategy"] {
  const value = stringValue(raw, "");
  if (assetStrategies.has(value as ReelPlan["scenes"][number]["assetStrategy"])) {
    return value as ReelPlan["scenes"][number]["assetStrategy"];
  }
  if (options.imageAssetMode === "original_only") return "original";
  if (index === 0) return "generated_cover";
  if (index === count - 1) return "generated_end_card";
  return "original";
}

function normalizeSellingPointSource(raw: unknown, fallback: ReelPlan["sellingPoints"][number]["source"]) {
  const value = stringValue(raw, fallback);
  const allowed = new Set(["metadata", "scraped_page", "vision", "user_input"]);
  return allowed.has(value) ? (value as ReelPlan["sellingPoints"][number]["source"]) : fallback;
}

function sourceForCar(car: NormalizedCar): ReelPlan["sellingPoints"][number]["source"] {
  if (car.source === "url") return "scraped_page";
  if (car.source === "manual") return "user_input";
  return "metadata";
}

function countForDuration(duration: number) {
  if (duration <= 10) return 4;
  if (duration <= 15) return 5;
  if (duration <= 20) return 6;
  return 7;
}

function clampSceneCount(value: number, duration: number) {
  const max = duration <= 10 ? 5 : duration <= 15 ? 6 : 8;
  return Math.max(3, Math.min(max, value));
}

function compactOverlay(value: string) {
  return shortenWords(sanitizeVehicleClaims(value), 7) || "View details";
}

function shortenWords(value: string, maxWords: number) {
  const words = value.replace(/\s+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return stripDanglingPrice(words.slice(0, maxWords).join(" "));
}

function sanitizeVehicleClaims(value: string) {
  return stripDanglingPrice(
    value
      .replace(/\b(white|black|silver|grey|gray|red|blue|brown|green|beige|yellow|orange|golden|maroon)\s+(suv|sedan|hatchback|mpv|muv|car|vehicle)\s+stance\b/gi, "exterior stance")
      .replace(/\b(white|black|silver|grey|gray|red|blue|brown|green|beige|yellow|orange|golden|maroon)\s+(suv|sedan|hatchback|mpv|muv|car|vehicle)\b/gi, "car")
      .replace(/\b(white|black|silver|grey|gray|red|blue|brown|green|beige|yellow|orange|golden|maroon)\s+(stance|finish|paint|colour|color|exterior)\b/gi, "exterior")
      .replace(/\bsuv\s+stance\b/gi, "exterior stance")
      .replace(/\bsuv\b/gi, "car")
      .replace(/\bcar\s+stance\b/gi, "exterior stance")
      .replace(/\s+/g, " ")
      .trim()
  );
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
  return /[.!?।]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function numberValue(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
