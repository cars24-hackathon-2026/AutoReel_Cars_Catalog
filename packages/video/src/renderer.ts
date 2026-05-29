import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { NormalizedImage, ReelPlan } from "@cars24/shared";
import { runFfmpeg } from "./ffmpeg.js";
import { probeOutput } from "./ffprobe.js";
import { prepareSceneImage, writeJson } from "./imagePrep.js";
import { createAssSubtitleFile, createSubtitleFile } from "./subtitles.js";
import { extendFinalSceneToDuration, normalizeSceneTimings } from "./timing.js";
import type { PreparedAssets, RenderedVideo, RendererOptions } from "./types.js";

export async function prepareAssets(params: {
  plan: ReelPlan;
  images: NormalizedImage[];
  outputDir: string;
}): Promise<PreparedAssets> {
  const sceneDir = join(params.outputDir, "scenes");
  await mkdir(sceneDir, { recursive: true });
  const imageMap = new Map(params.images.map((image) => [image.id, image]));
  const carLabel = [params.plan.car.year, params.plan.car.make, params.plan.car.model].filter(Boolean).join(" ");
  const sceneImages: PreparedAssets["sceneImages"] = [];
  for (const scene of params.plan.scenes) {
    const image = imageMap.get(scene.imageId);
    const outputPath = join(sceneDir, `${String(scene.order).padStart(2, "0")}-${scene.sceneId}.jpg`);
    await prepareSceneImage({ scene, image, outputPath, carLabel });
    sceneImages.push({ sceneId: scene.sceneId, path: outputPath, durationSec: scene.durationSec });
  }
  return { sceneImages, imageMap };
}

export async function downloadOrCopyImages(params: {
  plan: ReelPlan;
  images: NormalizedImage[];
  outputDir: string;
}) {
  return prepareAssets(params);
}

export async function createSceneClips(params: {
  assets: PreparedAssets;
  outputDir: string;
  ffmpegPath: string;
  fps: number;
  logFile: string;
}) {
  const clipDir = join(params.outputDir, "clips");
  await mkdir(clipDir, { recursive: true });
  const clips: string[] = [];
  for (const [index, sceneImage] of params.assets.sceneImages.entries()) {
    const clipPath = join(clipDir, `${String(index + 1).padStart(2, "0")}.mp4`);
    const frames = Math.max(1, Math.round(sceneImage.durationSec * params.fps));
    await runFfmpeg(
      params.ffmpegPath,
      [
        "-y",
        "-loop",
        "1",
        "-i",
        sceneImage.path,
        "-vf",
        `zoompan=z='min(zoom+0.00065,1.035)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=${params.fps},format=yuv420p`,
        "-t",
        sceneImage.durationSec.toFixed(3),
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        clipPath
      ],
      params.logFile
    );
    clips.push(clipPath);
  }
  return clips;
}

export async function createOverlayFiles() {
  return [];
}

export async function renderConcatWithTransitions(params: {
  clips: string[];
  outputDir: string;
  ffmpegPath: string;
  logFile: string;
}) {
  const listPath = join(params.outputDir, "concat-list.txt");
  const content = params.clips.map((clip) => `file '${escapeConcatPath(resolve(clip))}'`).join("\n");
  await writeFile(listPath, `${content}\n`, "utf8");
  const outputPath = join(params.outputDir, "video-only.mp4");
  await runFfmpeg(
    params.ffmpegPath,
    ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outputPath],
    params.logFile
  );
  return outputPath;
}

export async function muxAudio(params: {
  videoPath: string;
  audioPath: string;
  outputPath: string;
  subtitlePath?: string;
  ffmpegPath: string;
  logFile: string;
}) {
  const args = [
    "-y",
    "-i",
    params.videoPath,
    "-i",
    params.audioPath,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0"
  ];
  if (params.subtitlePath) {
    args.push("-vf", `ass='${escapeFilterPath(params.subtitlePath)}'`);
  }
  args.push(
    "-c:v",
    params.subtitlePath ? "libx264" : "copy",
    ...(params.subtitlePath ? ["-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"] : []),
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    params.outputPath
  );
  await runFfmpeg(
    params.ffmpegPath,
    args,
    params.logFile
  );
}

export async function renderReel(params: {
  plan: ReelPlan;
  images: NormalizedImage[];
  audioPath: string;
  audioDurationSec: number;
  options: RendererOptions;
}): Promise<RenderedVideo> {
  const finalDuration = Math.max(params.plan.targetDurationSec, params.audioDurationSec + 0.35);
  const plan = params.options.preserveSceneTimings
    ? extendFinalSceneToDuration(params.plan, finalDuration)
    : normalizeSceneTimings(params.plan, finalDuration);
  await mkdir(params.options.outputDir, { recursive: true });
  await mkdir(join(params.options.outputDir, "assets"), { recursive: true });
  await writeJson(join(params.options.outputDir, "plan.json"), plan);
  await createSubtitleFile(plan, join(params.options.outputDir, "subtitles.srt"));
  await createAssSubtitleFile(plan, join(params.options.outputDir, "subtitles.ass"));
  const assets = await prepareAssets({ plan, images: params.images, outputDir: params.options.outputDir });
  const clips = await createSceneClips({
    assets,
    outputDir: params.options.outputDir,
    ffmpegPath: params.options.ffmpegPath,
    fps: plan.renderDirectives.fps,
    logFile: join(params.options.outputDir, "render.log")
  });
  const videoOnly = await renderConcatWithTransitions({
    clips,
    outputDir: params.options.outputDir,
    ffmpegPath: params.options.ffmpegPath,
    logFile: join(params.options.outputDir, "render.log")
  });
  const finalPath = join(params.options.outputDir, "final.mp4");
  await muxAudio({
    videoPath: videoOnly,
    audioPath: params.audioPath,
    outputPath: finalPath,
    subtitlePath: join(params.options.outputDir, "subtitles.ass"),
    ffmpegPath: params.options.ffmpegPath,
    logFile: join(params.options.outputDir, "render.log")
  });
  const durationSec = await probeOutput(params.options.ffprobePath, finalPath).catch(() => finalDuration);
  return {
    finalPath,
    publicUrl: `${params.options.publicBaseUrl.replace(/\/$/, "")}/media/${params.options.requestId}/final.mp4`,
    durationSec,
    plan
  };
}

function escapeConcatPath(path: string) {
  return path.replace(/\\/g, "/").replace(/'/g, "'\\''");
}

function escapeFilterPath(path: string) {
  return path.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}
