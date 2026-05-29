import { spawn } from "node:child_process";

export async function probeDuration(ffprobePath: string, filePath: string): Promise<number> {
  const { stdout } = await runFfprobe(ffprobePath, [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath
  ]);
  const parsed = Number(stdout.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Could not probe media duration for ${filePath}`);
  }
  return parsed;
}

export const probeAudioDuration = probeDuration;
export const probeOutput = probeDuration;

async function runFfprobe(ffprobePath: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffprobePath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`ffprobe exited with code ${code}: ${stderr.slice(-1000)}`));
    });
  });
}
