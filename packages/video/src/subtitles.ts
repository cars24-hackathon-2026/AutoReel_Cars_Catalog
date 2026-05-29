import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ReelPlan } from "@cars24/shared";

export async function createSubtitleFile(plan: ReelPlan, outputPath: string) {
  await mkdir(dirname(outputPath), { recursive: true });
  const content = plan.subtitles
    .map(
      (sub) =>
        `${sub.index}\n${formatSrtTime(sub.startSec)} --> ${formatSrtTime(sub.endSec)}\n${sub.text.trim()}\n`
    )
    .join("\n");
  await writeFile(outputPath, content, "utf8");
}

export async function createAssSubtitleFile(plan: ReelPlan, outputPath: string) {
  await mkdir(dirname(outputPath), { recursive: true });
  const lines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Default,DejaVu Sans,52,&H00FFFFFF,&H000000FF,&HAA000000,&H8A000000,1,0,0,0,100,100,0,0,3,3,0,2,92,92,165,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...plan.subtitles.map(
      (sub) =>
        `Dialogue: 0,${formatAssTime(sub.startSec)},${formatAssTime(sub.endSec)},Default,,0,0,0,,${escapeAss(
          sub.text
        )}`
    )
  ];
  await writeFile(outputPath, lines.join("\n"), "utf8");
}

function formatSrtTime(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const milli = ms % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)},${String(milli).padStart(3, "0")}`;
}

function formatAssTime(seconds: number): string {
  const cs = Math.round(seconds * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const centi = cs % 100;
  return `${h}:${pad(m)}:${pad(s)}.${String(centi).padStart(2, "0")}`;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function escapeAss(value: string) {
  return value.replace(/[{}]/g, "").replace(/\n/g, "\\N");
}
