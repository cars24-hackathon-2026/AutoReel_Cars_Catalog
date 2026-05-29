import { createReadStream } from "node:fs";
import { access, mkdir, stat } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import cors from "@fastify/cors";
import Fastify from "fastify";
import { nanoid } from "nanoid";
import { createReelPlan, compressPlanScript, extractManualVehicleWithOpenAi, generateElevenLabsVoiceover, prepareAiImageAssets } from "@cars24/ai";
import { scrapeCars24Url } from "@cars24/scraper";
import {
  GenerateReelRequestSchema,
  ResolveInputRequestSchema,
  UpsertCarRequestSchema,
  VERSION,
  type ApiWarning,
  type GenerateReelRequest,
  type GenerateReelResponse,
  type NormalizedImage,
  type ReelPlan,
  type RenderResult
} from "@cars24/shared";
import { concatAudioSegments, createSilentAudio, probeAudioDuration, renderReel, retimePlanToSceneAudioDurations } from "@cars24/video";
import { z } from "zod";
import { loadConfig } from "./config.js";
import { cleanCarId, DemoContentStore } from "./services/contentStore.js";
import { createJob, getJob, updateJob } from "./services/jobs.js";
import { resolveManualInput, resolveUpsertCarInput } from "./services/manualInput.js";
import { loadMockCar } from "./services/mockCatalog.js";

const config = loadConfig();
const contentStore = new DemoContentStore(config.contentDbPath);
const ManualExtractRequestSchema = z.object({
  text: z.string().min(1).max(30000)
});
const app = Fastify({
  logger: {
    redact: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.OPENAI_API_KEY",
      "*.ELEVENLABS_API_KEY",
      "OPENAI_API_KEY",
      "ELEVENLABS_API_KEY"
    ]
  },
  bodyLimit: 25 * 1024 * 1024
});

await app.register(cors, {
  origin: true
});

app.get("/health", async () => ({
  ok: true,
  mode: config.localMockAi ? "mock" : "real-with-fallback",
  version: VERSION
}));

app.post("/api/extract-manual", async (request, reply) => {
  const parsed = ManualExtractRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid manual extraction request.", details: parsed.error.flatten() });
  }
  if (!config.openAiApiKey) {
    return { metadata: {}, source: "fallback" };
  }
  try {
    const metadata = await extractManualVehicleWithOpenAi({
      apiKey: config.openAiApiKey,
      model: config.openAiCurationModel,
      text: parsed.data.text
    });
    return { metadata, source: "openai" };
  } catch (error) {
    app.log.warn({ error }, "OpenAI manual extraction failed; client can use local fallback.");
    return { metadata: {}, source: "fallback" };
  }
});

app.get("/api/mock-cars/:carId", async (request, reply) => {
  const { carId } = request.params as { carId: string };
  const result = await loadMockCar({
    repoRoot: config.repoRoot,
    publicBaseUrl: config.publicBaseUrl,
    carId
  });
  if (!result) {
    return reply.code(404).send({ error: "Car ID not found." });
  }
  return result;
});

app.put("/api/cars/:carId", async (request, reply) => {
  const { carId } = request.params as { carId: string };
  if (!isSafeCarId(carId)) return reply.code(400).send({ error: "Invalid car ID." });
  const parsed = UpsertCarRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid car update request.", details: parsed.error.flatten() });
  }
  const existing = contentStore.getCar(carId);
  const normalized = resolveUpsertCarInput({
    carId,
    request: parsed.data,
    existing
  });
  return contentStore.upsertCar(normalized);
});

app.get("/api/cars/:carId", async (request, reply) => {
  const { carId } = request.params as { carId: string };
  if (!isSafeCarId(carId)) return reply.code(400).send({ error: "Invalid car ID." });
  const saved = contentStore.getCar(carId);
  if (saved) return saved;
  const result = await loadMockCar({
    repoRoot: config.repoRoot,
    publicBaseUrl: config.publicBaseUrl,
    carId
  });
  if (!result) {
    return reply.code(404).send({
      images: [],
      rejectedImages: [],
      warnings: [{ code: "CAR_NOT_FOUND", message: "Car ID not found.", recoverable: true }]
    });
  }
  return { ...result, warnings: [] };
});

app.get("/api/cars/:carId/generated-content", async (request, reply) => {
  const { carId } = request.params as { carId: string };
  const { includePlan } = request.query as { includePlan?: string };
  if (!isSafeCarId(carId)) return reply.code(400).send({ error: "Invalid car ID." });
  const savedCar = contentStore.getCar(carId);
  const fallbackCar = savedCar
    ? undefined
    : await loadMockCar({ repoRoot: config.repoRoot, publicBaseUrl: config.publicBaseUrl, carId });
  const content = contentStore.listGeneratedContent(carId, includePlan === "true");
  return {
    carId: cleanCarId(carId),
    car: content.car ?? fallbackCar?.car,
    items: content.items
  };
});

app.post("/api/resolve-input", async (request, reply) => {
  const parsed = ResolveInputRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input request.", details: parsed.error.flatten() });
  }

  if (parsed.data.type === "carId") {
    const saved = contentStore.getCar(parsed.data.carId);
    const result = saved ?? await loadMockCar({
      repoRoot: config.repoRoot,
      publicBaseUrl: config.publicBaseUrl,
      carId: parsed.data.carId
    });
    if (!result) {
      return reply.code(404).send({
        images: [],
        rejectedImages: [],
        warnings: [{ code: "CAR_NOT_FOUND", message: "Car ID not found.", recoverable: true }]
      });
    }
    return { ...result, warnings: [] };
  }

  if (parsed.data.type === "manual") {
    const result = resolveManualInput(parsed.data);
    if (!result.images.length) {
      return reply.code(422).send({
        car: result.car,
        images: [],
        rejectedImages: [],
        warnings: [{ code: "NO_MANUAL_IMAGES", message: "Upload at least one vehicle image.", recoverable: true }]
      });
    }
    return { ...result, warnings: [] };
  }

  try {
    const result = await scrapeCars24Url(parsed.data.url, {
      headless: config.scraperHeadless,
      maxImages: config.maxScrapeImages
    });
    if (!result.car || !result.images.length) {
      return reply.code(422).send({
        car: result.car,
        images: result.images,
        rejectedImages: result.rejectedImages,
        warnings: result.warnings.length
          ? result.warnings
          : [{ code: "URL_NO_DATA", message: "Could not resolve vehicle data from this URL.", recoverable: false }]
      });
    }
    return {
      car: result.car,
      images: result.images,
      rejectedImages: result.rejectedImages,
      warnings: result.warnings
    };
  } catch (error) {
    return reply.code(400).send({
      images: [],
      rejectedImages: [],
      warnings: [
        {
          code: "URL_REJECTED",
          message: error instanceof Error ? error.message : "URL could not be resolved.",
          recoverable: false
        }
      ]
    });
  }
});

app.post("/api/generate-reel", async (request, reply) => {
  const parsed = GenerateReelRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid generate request.", details: parsed.error.flatten() });
  }

  const jobId = nanoid(12);
  const requestId = nanoid(10);
  createJob(jobId);
  const response: GenerateReelResponse = {
    jobId,
    requestId,
    status: "queued",
    videos: [],
    warnings: []
  };
  updateJob(jobId, { requestId, status: "queued", step: "Queued", progress: 0, videos: [], warnings: [] });
  contentStore.createGenerationJob({
    jobId,
    requestId,
    carId: parsed.data.car.id,
    status: "queued",
    step: "Queued",
    progress: 0,
    videos: [],
    warnings: []
  });
  setImmediate(() => {
    void runGenerationJob(jobId, requestId, parsed.data).catch((error) => {
      app.log.error({ error, jobId, requestId }, "Background reel generation crashed.");
    });
  });
  return reply.code(202).send(response);
});

app.get("/api/jobs/:jobId", async (request, reply) => {
  const { jobId } = request.params as { jobId: string };
  const job = getJob(jobId) ?? contentStore.getGenerationJob(jobId);
  if (!job) return reply.code(404).send({ error: "Job not found." });
  return job;
});

app.get("/mock-assets/:filename", async (request, reply) => {
  const { filename } = request.params as { filename: string };
  const safeName = basename(filename);
  const filePath = resolve(config.repoRoot, "data", "mock-erp", "assets", safeName);
  if (!filePath.startsWith(resolve(config.repoRoot, "data", "mock-erp", "assets"))) {
    return reply.code(403).send({ error: "Forbidden" });
  }
  try {
    await access(filePath);
  } catch {
    return reply.code(404).send({ error: "Asset not found" });
  }
  reply.type(contentTypeFor(filePath));
  return reply.send(createReadStream(filePath));
});

app.get("/media/:requestId/:filename", async (request, reply) => {
  const { requestId, filename } = request.params as { requestId: string; filename: string };
  if (!/^[a-zA-Z0-9_-]+$/.test(requestId) || !/^[a-zA-Z0-9_.-]+$/.test(filename)) {
    return reply.code(400).send({ error: "Invalid media path." });
  }
  const filePath = resolve(config.repoRoot, "outputs", requestId, basename(filename));
  const safeRoot = resolve(config.repoRoot, "outputs", requestId);
  if (!filePath.startsWith(safeRoot)) {
    return reply.code(403).send({ error: "Forbidden" });
  }
  try {
    const info = await stat(filePath);
    reply.header("content-length", info.size);
  } catch {
    return reply.code(404).send({ error: "Media not found." });
  }
  reply.type(contentTypeFor(filePath));
  return reply.send(createReadStream(filePath));
});

async function runGenerationJob(jobId: string, requestId: string, payload: GenerateReelRequest) {
  const warnings: ApiWarning[] = [];
  const videos: RenderResult[] = [];
  contentStore.upsertCar({ car: payload.car, images: payload.images, rejectedImages: [] });
  patchJob(jobId, { requestId, status: "running", step: "AI curation", progress: 0.18, warnings, videos });

  try {
    for (let index = 0; index < payload.options.reelCount; index += 1) {
      const reelRequestId = payload.options.reelCount === 1 ? requestId : `${requestId}-${index + 1}`;
      const outputDir = join(config.repoRoot, "outputs", reelRequestId);
      const plan = await createReelPlan({
        requestId: reelRequestId,
        car: payload.car,
        images: payload.images,
        rejectedImages: [],
        options: payload.options,
        config: {
          localMockAi: config.localMockAi,
          enableAiImageAssets: config.enableAiImageAssets,
          openAiApiKey: config.openAiApiKey,
          openAiCurationModel: config.openAiCurationModel,
          openAiImageModel: config.openAiImageModel,
          elevenLabsApiKey: config.elevenLabsApiKey,
          elevenLabsVoiceId: config.elevenLabsVoiceId,
          elevenLabsVoiceLibraryJson: config.elevenLabsVoiceLibraryJson
        }
      });
      warnings.push(...plan.warnings);
      patchJob(jobId, { step: "Voice generation", progress: 0.42, warnings: [...warnings] });

      let audioPath = join(outputDir, "voiceover.mp3");
      let finalPlan = plan;
      let imagesForRender = payload.images as NormalizedImage[];
      let sceneTimingsLocked = false;
      let audioDurationSec: number = payload.options.durationSec;
      const shouldUseElevenLabs =
        !config.localMockAi &&
        payload.options.audioMode === "voiceover" &&
        plan.selectedVoice.provider === "elevenlabs";

      if (shouldUseElevenLabs) {
        if (shouldCompressBeforeVoice(finalPlan)) {
          finalPlan = compressPlanScript(finalPlan);
          warnings.push({
            code: "SCRIPT_COMPRESSED_BEFORE_VOICE",
            message: "Script was shortened before ElevenLabs generation to improve timing for the selected duration.",
            recoverable: true
          });
        }
        const sceneVoice = await generateSceneLockedVoiceover({
          plan: finalPlan,
          outputDir,
          ffmpegPath: config.ffmpegPath,
          ffprobePath: config.ffprobePath,
          elevenLabsApiKey: config.elevenLabsApiKey,
          elevenLabsModelId: config.elevenLabsModelId,
          logFile: join(outputDir, "render.log")
        });
        if (sceneVoice.ok) {
          finalPlan = sceneVoice.plan;
          audioPath = sceneVoice.audioPath;
          audioDurationSec = sceneVoice.audioDurationSec;
          sceneTimingsLocked = true;
          warnings.push({
            code: "SCENE_LOCKED_AUDIO",
            message: "Voiceover was generated per scene and visuals were timed from measured scene audio.",
            recoverable: true
          });
        } else {
          warnings.push({ code: "ELEVENLABS_SCENE_LOCK_FAILED", message: sceneVoice.reason, recoverable: true });
          const voice = await generateElevenLabsVoiceover({
            config: { apiKey: config.elevenLabsApiKey, modelId: config.elevenLabsModelId },
            voiceId: finalPlan.selectedVoice.voiceId,
            text: finalPlan.fullVoiceoverText,
            outputPath: audioPath
          });
          if (!voice.ok) {
            warnings.push({ code: "ELEVENLABS_FALLBACK", message: voice.reason, recoverable: true });
            await createSilentAudio({
              ffmpegPath: config.ffmpegPath,
              durationSec: payload.options.durationSec,
              outputPath: audioPath,
              logFile: join(outputDir, "render.log")
            });
          }
        }
      } else {
        warnings.push({
          code: "MOCK_AUDIO",
          message: "Mock placeholder audio was used instead of ElevenLabs voiceover.",
          recoverable: true
        });
        await createSilentAudio({
          ffmpegPath: config.ffmpegPath,
          durationSec: payload.options.durationSec,
          outputPath: audioPath,
          logFile: join(outputDir, "render.log")
        });
      }

      audioDurationSec = sceneTimingsLocked
        ? audioDurationSec
        : await probeAudioDuration(config.ffprobePath, audioPath).catch(() => payload.options.durationSec);

      if (audioDurationSec > payload.options.durationSec + 0.25 && shouldUseElevenLabs && !sceneTimingsLocked) {
        patchJob(jobId, { step: "Script + timing", progress: 0.5, warnings: [...warnings] });
        finalPlan = compressPlanScript(plan);
        audioPath = join(outputDir, "voiceover-compressed.mp3");
        const retry = await generateElevenLabsVoiceover({
          config: { apiKey: config.elevenLabsApiKey, modelId: config.elevenLabsModelId },
          voiceId: plan.selectedVoice.voiceId,
          text: finalPlan.fullVoiceoverText,
          outputPath: audioPath
        });
        if (!retry.ok) {
          warnings.push({ code: "ELEVENLABS_COMPRESS_RETRY_FAILED", message: retry.reason, recoverable: true });
          audioPath = join(outputDir, "voiceover.mp3");
        } else {
          audioDurationSec = await probeAudioDuration(config.ffprobePath, audioPath).catch(() => audioDurationSec);
        }
      }

      patchJob(jobId, { step: "Image assets", progress: 0.62, warnings: [...warnings] });
      const imageAssets = await prepareAiImageAssets({
        plan: finalPlan,
        images: imagesForRender,
        options: payload.options,
        config: {
          enableAiImageAssets: config.enableAiImageAssets,
          apiKey: config.openAiApiKey,
          imageModel: config.openAiImageModel,
          qaModel: config.openAiCurationModel
        },
        outputDir
      });
      finalPlan = imageAssets.plan;
      imagesForRender = imageAssets.images;
      warnings.push(...imageAssets.warnings);

      patchJob(jobId, { step: "FFmpeg render", progress: 0.72, warnings: [...warnings] });
      const rendered = await renderReel({
        plan: finalPlan,
        images: imagesForRender,
        audioPath,
        audioDurationSec,
        options: {
          ffmpegPath: config.ffmpegPath,
          ffprobePath: config.ffprobePath,
          outputDir,
          publicBaseUrl: config.publicBaseUrl,
          requestId: reelRequestId,
          preserveSceneTimings: sceneTimingsLocked
        }
      });

      const video: RenderResult = {
        url: rendered.publicUrl,
        localPath: toRepoRelative(rendered.finalPath),
        durationSec: rendered.durationSec,
        plan: rendered.plan
      };
      videos.push(video);
      contentStore.saveGeneratedContent({
        carId: payload.car.id,
        jobId,
        requestId: reelRequestId,
        video,
        warnings: [...warnings]
      });
      patchJob(jobId, {
        status: "running",
        step: "Saving output",
        progress: 0.9,
        videos: [...videos],
        warnings: [...warnings]
      });
    }

    patchJob(jobId, { status: "done", step: "Ready", progress: 1, videos, warnings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Reel generation failed.";
    const failedWarnings = [...warnings, { code: "RENDER_FAILED", message, recoverable: false }];
    patchJob(jobId, {
      status: "failed",
      step: "failed",
      progress: 1,
      error: message,
      videos,
      warnings: failedWarnings
    });
  }
}

function patchJob(jobId: string, patch: Parameters<typeof updateJob>[1]) {
  updateJob(jobId, patch);
  contentStore.updateGenerationJob(jobId, patch);
}

function isSafeCarId(carId: string) {
  return /^[a-zA-Z0-9_-]{3,64}$/.test(cleanCarId(carId));
}

function contentTypeFor(filePath: string) {
  if (filePath.endsWith(".mp4")) return "video/mp4";
  if (filePath.endsWith(".mp3")) return "audio/mpeg";
  if (filePath.endsWith(".svg")) return "image/svg+xml";
  if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) return "image/jpeg";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".json")) return "application/json";
  return "application/octet-stream";
}

async function generateSceneLockedVoiceover(input: {
  plan: ReelPlan;
  outputDir: string;
  ffmpegPath: string;
  ffprobePath: string;
  elevenLabsApiKey?: string;
  elevenLabsModelId: string;
  logFile: string;
}): Promise<{ ok: true; plan: ReelPlan; audioPath: string; audioDurationSec: number } | { ok: false; reason: string }> {
  const voiceId = input.plan.selectedVoice.voiceId;
  if (!voiceId) return { ok: false, reason: "No ElevenLabs voice ID is configured." };

  const sceneDir = join(input.outputDir, "voice-scenes");
  await mkdir(sceneDir, { recursive: true });
  const segmentPaths: string[] = [];
  const segmentDurations: number[] = [];

  for (const [index, scene] of input.plan.scenes.entries()) {
    const segmentPath = join(sceneDir, `${String(index + 1).padStart(2, "0")}-${scene.sceneId}.mp3`);
    const result = await generateElevenLabsVoiceover({
      config: { apiKey: input.elevenLabsApiKey, modelId: input.elevenLabsModelId },
      voiceId,
      text: scene.voiceoverText,
      outputPath: segmentPath
    });
    if (!result.ok) {
      return { ok: false, reason: `Scene ${index + 1} voice generation failed: ${result.reason}` };
    }
    const duration = await probeAudioDuration(input.ffprobePath, segmentPath).catch(() => undefined);
    if (!duration) return { ok: false, reason: `Could not measure scene ${index + 1} audio duration.` };
    segmentPaths.push(segmentPath);
    segmentDurations.push(duration);
  }

  const audioPath = join(input.outputDir, "voiceover-scene-locked.mp3");
  await concatAudioSegments({
    ffmpegPath: input.ffmpegPath,
    segmentPaths,
    outputPath: audioPath,
    logFile: input.logFile
  });
  const audioDurationSec = await probeAudioDuration(input.ffprobePath, audioPath);
  const finalDurationSec = Math.max(input.plan.targetDurationSec, audioDurationSec + 0.35);
  const plan = retimePlanToSceneAudioDurations(input.plan, segmentDurations, finalDurationSec);
  return { ok: true, plan, audioPath, audioDurationSec };
}

function shouldCompressBeforeVoice(plan: ReelPlan) {
  const words = plan.fullVoiceoverText.split(/\s+/).filter(Boolean).length;
  const maxWords =
    plan.targetDurationSec <= 10
      ? plan.language === "hi" || plan.language === "hinglish"
        ? 18
        : 22
      : plan.targetDurationSec <= 15
        ? plan.language === "hi" || plan.language === "hinglish"
          ? 30
          : 34
        : plan.targetDurationSec <= 20
          ? 48
          : 68;
  return words > maxWords;
}

function toRepoRelative(filePath: string) {
  return filePath.replace(config.repoRoot, "").replace(/^[/\\]/, "").replace(/\\/g, "/");
}

try {
  await app.listen({ port: config.apiPort, host: "0.0.0.0" });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
