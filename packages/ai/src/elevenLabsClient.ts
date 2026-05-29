import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export type ElevenLabsConfig = {
  apiKey?: string;
  modelId?: string;
};

export async function generateElevenLabsVoiceover(input: {
  config: ElevenLabsConfig;
  voiceId?: string;
  text: string;
  outputPath: string;
}): Promise<{ ok: true; path: string } | { ok: false; reason: string }> {
  const apiKey = sanitizeKey(input.config.apiKey);
  if (!apiKey) return { ok: false, reason: "ElevenLabs API key is missing." };
  if (!input.voiceId) return { ok: false, reason: "No ElevenLabs voice ID is configured." };
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(input.voiceId)}`, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "content-type": "application/json",
        accept: "audio/mpeg"
      },
      body: JSON.stringify({
        text: input.text,
        model_id: input.config.modelId || "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.48,
          similarity_boost: 0.78,
          style: 0.25,
          use_speaker_boost: true
        }
      }),
      signal: AbortSignal.timeout(45000)
    });
    if (!response.ok) {
      return { ok: false, reason: `ElevenLabs returned HTTP ${response.status}.` };
    }
    await mkdir(dirname(input.outputPath), { recursive: true });
    await writeFile(input.outputPath, Buffer.from(await response.arrayBuffer()));
    return { ok: true, path: input.outputPath };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message.replace(apiKey, "[redacted]") : "Voice generation failed."
    };
  }
}

function sanitizeKey(value?: string) {
  if (!value || value === "replace_me") return undefined;
  return value;
}
