import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: ".env.docker" });
dotenv.config();

export type AppConfig = {
  repoRoot: string;
  contentDbPath: string;
  apiPort: number;
  publicBaseUrl: string;
  localMockAi: boolean;
  enableAiImageAssets: boolean;
  openAiApiKey?: string;
  openAiCurationModel: string;
  openAiImageModel: string;
  elevenLabsApiKey?: string;
  elevenLabsModelId: string;
  elevenLabsVoiceId?: string;
  elevenLabsVoiceLibraryJson?: string;
  ffmpegPath: string;
  ffprobePath: string;
  scraperHeadless: boolean;
  maxScrapeImages: number;
};

export function loadConfig(): AppConfig {
  const repoRoot = findRepoRoot();
  const apiPort = numberEnv("API_PORT", 4311);
  return {
    repoRoot,
    contentDbPath: process.env.CONTENT_DB_PATH || join(repoRoot, "outputs", "demo-content.sqlite"),
    apiPort,
    publicBaseUrl: process.env.LOCAL_PUBLIC_BASE_URL || `http://localhost:${apiPort}`,
    localMockAi: boolEnv("LOCAL_MOCK_AI", false),
    enableAiImageAssets: boolEnv("ENABLE_AI_IMAGE_ASSETS", true),
    openAiApiKey: usableSecret(process.env.OPENAI_API_KEY),
    openAiCurationModel: process.env.OPENAI_CURATION_MODEL || "gpt-4o-2024-08-06",
    openAiImageModel: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2",
    elevenLabsApiKey: usableSecret(process.env.ELEVENLABS_API_KEY),
    elevenLabsModelId: process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2",
    elevenLabsVoiceId: usableSecret(process.env.ELEVENLABS_VOICE_ID),
    elevenLabsVoiceLibraryJson: process.env.ELEVENLABS_VOICE_LIBRARY_JSON,
    ffmpegPath: process.env.FFMPEG_PATH || "ffmpeg",
    ffprobePath: process.env.FFPROBE_PATH || "ffprobe",
    scraperHeadless: boolEnv("SCRAPER_HEADLESS", true),
    maxScrapeImages: numberEnv("MAX_SCRAPE_IMAGES", 50)
  };
}

function usableSecret(value?: string) {
  if (!value || value === "replace_me") return undefined;
  return value;
}

function boolEnv(name: string, fallback: boolean) {
  const value = process.env[name];
  if (!value) return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function numberEnv(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

function findRepoRoot() {
  const start = process.cwd();
  let cursor = start;
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(join(cursor, "data", "mock-erp"))) return cursor;
    const parent = resolve(cursor, "..");
    if (parent === cursor) break;
    cursor = parent;
  }
  const here = dirname(fileURLToPath(import.meta.url));
  cursor = here;
  for (let i = 0; i < 8; i += 1) {
    if (existsSync(join(cursor, "data", "mock-erp"))) return cursor;
    const parent = resolve(cursor, "..");
    if (parent === cursor) break;
    cursor = parent;
  }
  return start;
}
