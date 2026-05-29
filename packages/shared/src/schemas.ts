import { z } from "zod";
import {
  DEFAULT_REEL_COUNT,
  DEFAULT_REEL_DURATION_SECONDS,
  LANGUAGES,
  MAX_IMAGES,
  REEL_MODES
} from "./constants.js";

export const ReelDurationSchema = z.union([
  z.literal(10),
  z.literal(15),
  z.literal(20),
  z.literal(25),
  z.literal(30)
]);

export const ReelCountSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

export const ApiWarningSchema = z.object({
  code: z.string(),
  message: z.string(),
  recoverable: z.boolean().default(true)
});

export const NormalizedCarSchema = z.object({
  id: z.string().min(1),
  source: z.enum(["mock", "url", "manual"]),
  url: z.string().url().optional(),
  make: z.string().optional(),
  model: z.string().optional(),
  variant: z.string().optional(),
  year: z.number().int().min(1900).max(2100).optional(),
  price: z.string().optional(),
  city: z.string().optional(),
  fuel: z.string().optional(),
  transmission: z.string().optional(),
  odometerKm: z.number().int().nonnegative().optional(),
  ownerCount: z.number().int().nonnegative().optional(),
  color: z.string().optional(),
  registrationYear: z.number().int().min(1900).max(2100).optional(),
  highlights: z.array(z.string()).default([]),
  features: z.array(z.string()).default([]),
  imperfections: z.array(z.string()).default([]),
  trustSignals: z.array(z.string()).default([]),
  raw: z.unknown().optional()
});

export const NormalizedImageSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  localPath: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  source: z.enum(["mock", "scraped", "upload", "generated"]),
  index: z.number().int().nonnegative(),
  roleHint: z.string().optional(),
  status: z.enum(["candidate", "validated", "rejected"]),
  rejectionReason: z.string().optional(),
  perceptualHash: z.string().optional(),
  visionTags: z.array(z.string()).optional()
});

export const SellingPointSchema = z.object({
  label: z.string(),
  source: z.enum(["metadata", "scraped_page", "vision", "user_input"]),
  confidence: z.number().min(0).max(1),
  evidence: z.string()
});

export const SceneSchema = z.object({
  sceneId: z.string(),
  order: z.number().int().nonnegative(),
  type: z.enum([
    "hook",
    "cover",
    "exterior",
    "interior",
    "feature",
    "proof",
    "lifestyle",
    "cta",
    "end_card"
  ]),
  imageId: z.string(),
  imageUrl: z.string(),
  imageRole: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  durationSec: z.number().positive(),
  voiceoverText: z.string(),
  subtitleText: z.string(),
  overlayText: z.string(),
  visualText: z
    .object({
      badge: z.string().optional(),
      title: z.string(),
      body: z.string().optional()
    })
    .optional(),
  annotation: z
    .object({
      label: z.string(),
      normalizedBox: z
        .object({
          x: z.number().min(0).max(1),
          y: z.number().min(0).max(1),
          w: z.number().min(0).max(1),
          h: z.number().min(0).max(1)
        })
        .optional(),
      normalizedPoint: z
        .object({
          x: z.number().min(0).max(1),
          y: z.number().min(0).max(1)
        })
        .optional(),
      confidence: z.number().min(0).max(1),
      avoidIfUncertain: z.boolean()
    })
    .optional(),
  safeTextRegion: z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    w: z.number().min(0).max(1),
    h: z.number().min(0).max(1),
    reason: z.string()
  }),
  motion: z.object({
    type: z.enum(["push_in", "pull_out", "pan_left", "pan_right", "tilt_up", "tilt_down", "static"]),
    intensity: z.enum(["subtle", "medium"])
  }),
  transition: z.enum(["cut", "crossfade", "slide", "whip", "flash"]),
  assetStrategy: z.enum([
    "original",
    "ai_enhanced_reference_locked",
    "generated_cover",
    "generated_end_card"
  ])
});

export const ReelPlanSchema = z.object({
  requestId: z.string(),
  car: NormalizedCarSchema,
  reelMode: z.enum(REEL_MODES),
  language: z.enum(LANGUAGES),
  targetDurationSec: ReelDurationSchema,
  actualPlannedDurationSec: z.number().positive(),
  selectedVoice: z.object({
    provider: z.enum(["elevenlabs", "mock"]),
    voiceId: z.string().optional(),
    label: z.string().optional(),
    rationale: z.string(),
    language: z.string()
  }),
  sellingPoints: z.array(SellingPointSchema),
  rejectedImages: z.array(
    z.object({
      imageId: z.string(),
      url: z.string(),
      reason: z.string()
    })
  ),
  scenes: z.array(SceneSchema).min(1),
  fullVoiceoverText: z.string(),
  subtitles: z.array(
    z.object({
      index: z.number().int().positive(),
      startSec: z.number().nonnegative(),
      endSec: z.number().positive(),
      text: z.string()
    })
  ),
  renderDirectives: z.object({
    aspectRatio: z.enum(["9:16", "1:1"]),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().positive(),
    avoidCropSubject: z.boolean(),
    backgroundStrategy: z.enum(["blurred_fill", "smart_crop", "contain_with_gradient"])
  }),
  warnings: z.array(ApiWarningSchema)
});

export const ManualUploadImageSchema = z.object({
  name: z.string().min(1),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]),
  dataUrl: z.string().min(1)
});

export const ManualMetadataSchema = z.object({
  make: z.string().optional(),
  model: z.string().optional(),
  variant: z.string().optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  price: z.string().optional(),
  city: z.string().optional(),
  fuel: z.string().optional(),
  transmission: z.string().optional(),
  odometerKm: z.coerce.number().int().nonnegative().optional(),
  ownerCount: z.coerce.number().int().nonnegative().optional(),
  color: z.string().optional(),
  highlights: z.array(z.string()).default([]),
  features: z.array(z.string()).default([]),
  imperfections: z.array(z.string()).default([])
});

export const ResolveInputRequestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("carId"),
    carId: z.string().regex(/^@?[A-Za-z0-9_-]{3,64}$/)
  }),
  z.object({
    type: z.literal("url"),
    url: z.string().url()
  }),
  z.object({
    type: z.literal("manual"),
    metadata: ManualMetadataSchema,
    uploadedImages: z.array(ManualUploadImageSchema).max(MAX_IMAGES)
  })
]);

export const ResolveInputResponseSchema = z.object({
  car: NormalizedCarSchema.optional(),
  images: z.array(NormalizedImageSchema).default([]),
  rejectedImages: z.array(NormalizedImageSchema).default([]),
  warnings: z.array(ApiWarningSchema).default([])
});

export const GenerateOptionsSchema = z.object({
  reelCount: ReelCountSchema.default(DEFAULT_REEL_COUNT),
  durationSec: ReelDurationSchema.default(DEFAULT_REEL_DURATION_SECONDS),
  language: z.enum(LANGUAGES).default("auto"),
  reelMode: z.enum(REEL_MODES).default("product_reel"),
  naturalLanguageIntent: z.string().optional().default(""),
  aspectRatio: z.enum(["9:16", "1:1"]).default("9:16"),
  audioMode: z.enum(["voiceover", "silent"]).default("voiceover"),
  imageAssetMode: z
    .enum(["original_only", "ai_enhanced_scene_cards", "mixed_original_plus_ai_enhanced"])
    .default("mixed_original_plus_ai_enhanced"),
  voiceStrategy: z.enum(["auto", "fallback"]).default("auto")
});

export const GenerateReelRequestSchema = z.object({
  inputSource: z.enum(["mock", "url", "manual"]),
  car: NormalizedCarSchema,
  images: z.array(NormalizedImageSchema).min(1).max(MAX_IMAGES),
  options: GenerateOptionsSchema
});

export const RenderResultSchema = z.object({
  url: z.string().url(),
  localPath: z.string(),
  durationSec: z.number().positive(),
  plan: ReelPlanSchema
});

export const GenerateReelResponseSchema = z.object({
  jobId: z.string(),
  requestId: z.string(),
  status: z.enum(["queued", "running", "done", "failed"]),
  videos: z.array(RenderResultSchema),
  warnings: z.array(ApiWarningSchema)
});

export const UpsertCarRequestSchema = z.object({
  metadata: ManualMetadataSchema,
  uploadedImages: z.array(ManualUploadImageSchema).max(MAX_IMAGES).default([])
});

export const GeneratedContentItemSchema = z.object({
  id: z.string(),
  carId: z.string(),
  requestId: z.string(),
  jobId: z.string(),
  reelMode: z.enum(REEL_MODES),
  durationSec: z.number().positive(),
  videoUrl: z.string().url(),
  localPath: z.string(),
  createdAt: z.string(),
  warnings: z.array(ApiWarningSchema),
  plan: ReelPlanSchema.optional()
});

export const GeneratedContentListResponseSchema = z.object({
  carId: z.string(),
  car: NormalizedCarSchema.optional(),
  items: z.array(GeneratedContentItemSchema)
});

export const JobStatusSchema = z.object({
  jobId: z.string(),
  requestId: z.string().optional(),
  status: z.enum(["queued", "running", "done", "failed"]),
  step: z.string().optional(),
  progress: z.number().min(0).max(1),
  videos: z.array(RenderResultSchema).default([]),
  warnings: z.array(ApiWarningSchema).default([]),
  error: z.string().optional()
});

export type ApiWarning = z.infer<typeof ApiWarningSchema>;
export type NormalizedCar = z.infer<typeof NormalizedCarSchema>;
export type NormalizedImage = z.infer<typeof NormalizedImageSchema>;
export type ReelPlan = z.infer<typeof ReelPlanSchema>;
export type ResolveInputRequest = z.infer<typeof ResolveInputRequestSchema>;
export type ResolveInputResponse = z.infer<typeof ResolveInputResponseSchema>;
export type GenerateReelRequest = z.infer<typeof GenerateReelRequestSchema>;
export type GenerateReelResponse = z.infer<typeof GenerateReelResponseSchema>;
export type GenerateOptions = z.infer<typeof GenerateOptionsSchema>;
export type UpsertCarRequest = z.infer<typeof UpsertCarRequestSchema>;
export type GeneratedContentItem = z.infer<typeof GeneratedContentItemSchema>;
export type GeneratedContentListResponse = z.infer<typeof GeneratedContentListResponseSchema>;
export type JobStatus = z.infer<typeof JobStatusSchema>;
export type RenderResult = z.infer<typeof RenderResultSchema>;
