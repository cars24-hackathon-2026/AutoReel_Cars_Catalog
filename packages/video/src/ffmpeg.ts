import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export async function runFfmpeg(
  ffmpegPath: string,
  args: string[],
  logFile?: string
): Promise<{ stdout: string; stderr: string }> {
  await ensureParent(logFile);
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", async (code) => {
      if (logFile) {
        await writeFile(logFile, [`$ ${ffmpegPath} ${args.join(" ")}`, stdout, stderr].join("\n"), {
          encoding: "utf8"
        }).catch(() => undefined);
      }
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-1500)}`));
    });
  });
}

export async function createSilentAudio(params: {
  ffmpegPath: string;
  durationSec: number;
  outputPath: string;
  logFile?: string;
}) {
  await ensureParent(params.outputPath);
  await runFfmpeg(
    params.ffmpegPath,
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=channel_layout=stereo:sample_rate=44100",
      "-t",
      params.durationSec.toFixed(3),
      "-q:a",
      "9",
      "-acodec",
      "libmp3lame",
      params.outputPath
    ],
    params.logFile
  );
}

export async function concatAudioSegments(params: {
  ffmpegPath: string;
  segmentPaths: string[];
  outputPath: string;
  logFile?: string;
}) {
  await ensureParent(params.outputPath);
  const listPath = `${params.outputPath}.concat.txt`;
  const content = params.segmentPaths.map((segmentPath) => `file '${escapeConcatPath(resolve(segmentPath))}'`).join("\n");
  await writeFile(listPath, `${content}\n`, "utf8");
  await runFfmpeg(
    params.ffmpegPath,
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-c:a",
      "libmp3lame",
      "-q:a",
      "2",
      params.outputPath
    ],
    params.logFile
  );
}

async function ensureParent(filePath?: string) {
  if (!filePath) return;
  await mkdir(dirname(filePath), { recursive: true });
}

function escapeConcatPath(path: string) {
  return path.replace(/\\/g, "/").replace(/'/g, "'\\''");
}
