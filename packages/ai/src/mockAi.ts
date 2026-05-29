import type { ApiWarning, GenerateOptions, NormalizedCar, NormalizedImage, ReelPlan } from "@cars24/shared";
import { ReelPlanSchema } from "@cars24/shared";
import { inferLanguage, selectVoice } from "./voiceSelection.js";

type SceneCopy = {
  type: ReelPlan["scenes"][number]["type"];
  voice: string;
  subtitle: string;
  overlay: string;
};

export function createMockReelPlan(input: {
  requestId: string;
  car: NormalizedCar;
  images: NormalizedImage[];
  rejectedImages: NormalizedImage[];
  options: GenerateOptions;
  voiceLibraryJson?: string;
  fallbackVoiceId?: string;
  warnings?: ApiWarning[];
  localMockAi?: boolean;
}): ReelPlan {
  const language = inferLanguage(input.options.language, input.options.naturalLanguageIntent);
  const selectedVoice = selectVoice({
    options: input.options,
    car: input.car,
    libraryJson: input.voiceLibraryJson,
    fallbackVoiceId: input.fallbackVoiceId,
    localMockAi: input.localMockAi ?? true
  });
  const images = input.images.filter((image) => image.status === "validated");
  const sceneCount = countForDuration(input.options.durationSec);
  const chosen = chooseImages(images, sceneCount);
  const sellingPoints = buildSellingPoints(input.car);
  const sceneCopies = buildSceneCopies(input.car, input.options, language, sellingPoints, chosen);
  const sceneDuration = input.options.durationSec / sceneCount;
  let cursor = 0;
  const scenes: ReelPlan["scenes"] = sceneCopies.map((copy, index) => {
    const image = selectImageForScene(copy, chosen, index);
    const durationSec = index === sceneCopies.length - 1 ? input.options.durationSec - cursor : sceneDuration;
    const startSec = round(cursor);
    cursor += durationSec;
    return {
      sceneId: `scene-${index + 1}`,
      order: index,
      type: copy.type,
      imageId: image.id,
      imageUrl: image.url,
      imageRole: image.roleHint ?? copy.type,
      startSec,
      endSec: round(cursor),
      durationSec: round(durationSec),
      voiceoverText: copy.voice,
      subtitleText: copy.subtitle,
      overlayText: copy.overlay,
      safeTextRegion: {
        x: 0.06,
        y: 0.78,
        w: 0.88,
        h: 0.14,
        reason: "Bottom band leaves the vehicle centered and visible."
      },
      motion: {
        type: index % 3 === 0 ? "push_in" : index % 3 === 1 ? "pan_right" : "pull_out",
        intensity: "subtle"
      },
      transition: index === 0 ? "cut" : "crossfade",
      assetStrategy:
        input.options.imageAssetMode === "original_only"
          ? "original"
          : index === 0
            ? "generated_cover"
            : index === sceneCopies.length - 1
              ? "generated_end_card"
              : "original"
    };
  });
  const subtitles = scenes.map((scene, index) => ({
    index: index + 1,
    startSec: scene.startSec,
    endSec: scene.endSec,
    text: scene.subtitleText
  }));
  const warnings = [
    ...(input.warnings ?? []),
    {
      code: "MOCK_AI_PLAN",
      message: "Deterministic local planner used; no OpenAI calls were made.",
      recoverable: true
    }
  ];
  const plan: ReelPlan = {
    requestId: input.requestId,
    car: input.car,
    reelMode: input.options.reelMode,
    language,
    targetDurationSec: input.options.durationSec,
    actualPlannedDurationSec: input.options.durationSec,
    selectedVoice,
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

function selectImageForScene(copy: SceneCopy, images: NormalizedImage[], index: number) {
  if (copy.type === "cta" || copy.type === "end_card") {
    return (
      images.find((image) => /front|side|rear|exterior/i.test(image.roleHint ?? "")) ??
      images[index % images.length]!
    );
  }
  return images[index % images.length]!;
}

function countForDuration(duration: number) {
  if (duration <= 10) return 4;
  if (duration <= 15) return 5;
  if (duration <= 20) return 6;
  return 7;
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
  const exterior = safe.filter((image) => /front|side|rear|exterior/i.test(image.roleHint ?? ""));
  const interior = safe.filter((image) => /interior|dashboard|cabin/i.test(image.roleHint ?? ""));
  const detail = safe.filter((image) => /detail|wheel|headlamp/i.test(image.roleHint ?? ""));
  const ordered = [exterior[0], exterior[1], interior[0], detail[0], exterior[2], safe[0]].filter(
    Boolean
  ) as NormalizedImage[];
  while (ordered.length < count) ordered.push(safe[ordered.length % safe.length]!);
  return ordered.slice(0, count);
}

function buildSellingPoints(car: NormalizedCar): ReelPlan["sellingPoints"] {
  const points: ReelPlan["sellingPoints"] = [];
  const name = [car.year, car.make, car.model, car.variant].filter(Boolean).join(" ");
  if (name) points.push({ label: name, source: "metadata", confidence: 1, evidence: "Vehicle metadata" });
  if (car.transmission)
    points.push({
      label: `${car.transmission} convenience`,
      source: "metadata",
      confidence: 0.95,
      evidence: "Transmission field"
    });
  if (car.odometerKm)
    points.push({
      label: `${Math.round(car.odometerKm / 1000)}k km driven`,
      source: "metadata",
      confidence: 0.9,
      evidence: "Odometer field"
    });
  if (car.ownerCount)
    points.push({
      label: `${car.ownerCount} owner`,
      source: "metadata",
      confidence: 0.9,
      evidence: "Owner count field"
    });
  for (const highlight of car.highlights.slice(0, 3)) {
    points.push({
      label: highlight,
      source: car.source === "url" ? "scraped_page" : "metadata",
      confidence: 0.86,
      evidence: "Listing highlight"
    });
  }
  return points.slice(0, 5);
}

function buildSceneCopies(
  car: NormalizedCar,
  options: GenerateOptions,
  language: ReelPlan["language"],
  sellingPoints: ReelPlan["sellingPoints"],
  images: NormalizedImage[]
): SceneCopy[] {
  const name = [car.year, car.make, car.model].filter(Boolean).join(" ") || "this car";
  const price = car.price ? ` at ${car.price}` : "";
  const location = car.city ? ` in ${car.city}` : "";
  const top = sellingPoints[1]?.label ?? sellingPoints[0]?.label ?? "verified details";
  const mode = options.reelMode;
  const hasInterior = images.some((image) => /interior|dashboard|cabin/i.test(image.roleHint ?? ""));
  const feature = car.features[0] ?? car.highlights[0] ?? top;
  const cta = car.source === "manual" ? "Review the details and generate your buyer-ready reel." : "Tap to view details or book a test drive.";

  if (language === "hinglish") {
    const copies: SceneCopy[] = [
      {
        type: "hook",
        voice: `${name}${price} - quick buyer tour shuru karte hain.`,
        subtitle: `${name}${price} - quick buyer tour.`,
        overlay: `${name}`
      },
      {
        type: "exterior",
        voice: `Exterior clean lag raha hai, aur ${top.toLowerCase()} is the main hook.`,
        subtitle: `Main hook: ${top}`,
        overlay: "Strong first look"
      },
      {
        type: hasInterior ? "interior" : "feature",
        voice: `${hasInterior ? "Cabin view mein" : "Listing details mein"} ${feature.toLowerCase()} verified hai.`,
        subtitle: feature,
        overlay: "Verified feature"
      },
      {
        type: "proof",
        voice: `${car.fuel ?? "Fuel"} ${car.transmission ?? "drive"} setup daily use ke liye practical hai${location}.`,
        subtitle: `${car.fuel ?? "Fuel"} • ${car.transmission ?? "Drive"}`,
        overlay: "Daily-drive angle"
      },
      {
        type: "cta",
        voice: `Agar match lag raha hai, details dekho aur test drive book karo.`,
        subtitle: "View details. Book test drive.",
        overlay: "Book a test drive"
      }
    ];
    return fitSceneCount(copies, countForDuration(options.durationSec));
  }

  if (language === "hi") {
    const copies: SceneCopy[] = [
      {
        type: "hook",
        voice: `${name}${price} के लिए यह छोटा सा buyer tour देखिए।`,
        subtitle: `${name}${price}`,
        overlay: `${name}`
      },
      {
        type: "exterior",
        voice: `पहला strong point है ${top}.`,
        subtitle: `Strong point: ${top}`,
        overlay: "Strong first look"
      },
      {
        type: hasInterior ? "interior" : "feature",
        voice: `${feature} verified detail में शामिल है।`,
        subtitle: feature,
        overlay: "Verified detail"
      },
      {
        type: "proof",
        voice: `${car.fuel ?? "Fuel"} और ${car.transmission ?? "drive"} setup daily use के लिए practical है।`,
        subtitle: `${car.fuel ?? "Fuel"} • ${car.transmission ?? "Drive"}`,
        overlay: "Daily use ready"
      },
      {
        type: "cta",
        voice: `Details देखें और test drive book करें।`,
        subtitle: "Details देखें. Test drive book करें.",
        overlay: "Book test drive"
      }
    ];
    return fitSceneCount(copies, countForDuration(options.durationSec));
  }

  const tonePrefix =
    mode === "premium_showroom"
      ? "A polished pick"
      : mode === "budget_value_buyer"
        ? "Value-focused buyers"
        : mode === "family_practicality"
          ? "For family drives"
          : "Quick buyer tour";
  const copies: SceneCopy[] = [
    {
      type: "hook",
      voice: `${tonePrefix}: ${name}${price}${location}.`,
      subtitle: `${name}${price}`,
      overlay: `${name}`
    },
    {
      type: "exterior",
      voice: `The exterior view shows a clean SUV stance and the ${car.color ?? "listed"} finish.`,
      subtitle: `${car.color ?? "Clean"} SUV stance`,
      overlay: "SUV stance"
    },
    {
      type: hasInterior ? "interior" : "feature",
      voice: `${hasInterior ? "Inside the cabin" : "From the listing"}, ${feature} stands out.`,
      subtitle: feature,
      overlay: "Feature highlight"
    },
    {
      type: "proof",
      voice: `This detail shot supports the polished look, while ${car.fuel ?? "fuel"} and ${
        car.transmission ?? "drive"
      } keep ownership practical.`,
      subtitle: `${car.fuel ?? "Fuel"} • ${car.transmission ?? "Drive"}`,
      overlay: "Polished details"
    },
    {
      type: "cta",
      voice: cta,
      subtitle: cta,
      overlay: "View details"
    }
  ];
  return fitSceneCount(copies, countForDuration(options.durationSec));
}

function fitSceneCount(copies: SceneCopy[], count: number) {
  if (copies.length <= count) return copies;
  const cta = copies.at(-1);
  if (!cta) return copies.slice(0, count);
  return [...copies.slice(0, Math.max(1, count - 1)), cta];
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
