import type { NormalizedImage, ReelPlan } from "@cars24/shared";

export type RendererOptions = {
  ffmpegPath: string;
  ffprobePath: string;
  outputDir: string;
  publicBaseUrl: string;
  requestId: string;
  preserveSceneTimings?: boolean;
};

export type RenderedVideo = {
  finalPath: string;
  publicUrl: string;
  durationSec: number;
  plan: ReelPlan;
};

export type PreparedAssets = {
  sceneImages: Array<{
    sceneId: string;
    path: string;
    durationSec: number;
  }>;
  imageMap: Map<string, NormalizedImage>;
};
