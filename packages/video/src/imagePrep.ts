import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";
import type { NormalizedImage, ReelPlan } from "@cars24/shared";

const WIDTH = 1080;
const HEIGHT = 1920;

export async function prepareSceneImage(params: {
  scene: ReelPlan["scenes"][number];
  image?: NormalizedImage;
  outputPath: string;
  carLabel: string;
}) {
  await mkdir(dirname(params.outputPath), { recursive: true });
  const source = await loadImageBuffer(params.image);
  const foreground = await sharp(source, { failOn: "none", animated: false })
    .resize({ width: 980, height: 1320, fit: "inside", withoutEnlargement: false })
    .png()
    .toBuffer();
  const background = await sharp(source, { failOn: "none", animated: false })
    .resize(WIDTH, HEIGHT, { fit: "cover" })
    .blur(24)
    .modulate({ brightness: 0.82, saturation: 0.9 })
    .png()
    .toBuffer();
  const foregroundMeta = await sharp(foreground).metadata();
  const left = Math.round((WIDTH - (foregroundMeta.width ?? 980)) / 2);
  const top = Math.round(310 + Math.max(0, 620 - (foregroundMeta.height ?? 980)) / 6);
  const overlay = Buffer.from(createOverlaySvg(params.scene.overlayText, params.carLabel));

  await sharp({
    create: {
      width: WIDTH,
      height: HEIGHT,
      channels: 4,
      background: "#111827"
    }
  })
    .composite([
      { input: background, left: 0, top: 0 },
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><rect width="100%" height="100%" fill="rgba(15,23,42,0.20)"/><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(15,23,42,0.78)"/><stop offset="0.45" stop-color="rgba(15,23,42,0.02)"/><stop offset="1" stop-color="rgba(15,23,42,0.70)"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`
        ),
        left: 0,
        top: 0
      },
      { input: foreground, left, top },
      { input: overlay, left: 0, top: 0 }
    ])
    .jpeg({ quality: 91, mozjpeg: true })
    .toFile(params.outputPath);
}

async function loadImageBuffer(image?: NormalizedImage): Promise<Buffer> {
  if (image?.localPath) {
    return readFile(image.localPath);
  }
  if (image?.url?.startsWith("data:")) {
    const base64 = image.url.split(",", 2)[1] ?? "";
    return Buffer.from(base64, "base64");
  }
  if (image?.url?.startsWith("http")) {
    const response = await fetch(image.url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Image download failed with HTTP ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  }
  return fallbackImage();
}

function fallbackImage(): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><rect width="100%" height="100%" fill="#e2e8f0"/><path d="M300 650c35-120 135-210 290-260h410c150 45 250 130 300 260z" fill="#fff" stroke="#94a3b8" stroke-width="14"/><circle cx="540" cy="700" r="90" fill="#111827"/><circle cx="1060" cy="700" r="90" fill="#111827"/><text x="800" y="520" text-anchor="middle" font-family="Arial" font-size="74" font-weight="900" fill="#334155">Vehicle image</text></svg>`
  );
}

function createOverlaySvg(title: string, subtitle: string): string {
  const titleLines = wrap(title || "Ready to drive", 18).slice(0, 2);
  const subLines = wrap(subtitle, 24).slice(0, 1);
  const titleTspans = titleLines
    .map((line, index) => `<tspan x="82" dy="${index === 0 ? 0 : 78}">${escapeXml(line)}</tspan>`)
    .join("");
  const subTspans = subLines
    .map((line, index) => `<tspan x="82" dy="${index === 0 ? 0 : 44}">${escapeXml(line)}</tspan>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect x="62" y="92" width="250" height="56" rx="28" fill="#F7C948"/>
    <text x="187" y="130" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="800" fill="#111827">AI REEL</text>
    <rect x="60" y="1540" width="960" height="228" rx="34" fill="rgba(15,23,42,0.76)"/>
    <text x="82" y="1627" font-family="Arial, sans-serif" font-size="62" font-weight="900" fill="#ffffff">${titleTspans}</text>
    <text x="82" y="1744" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#FDE68A">${subTspans}</text>
  </svg>`;
}

function wrap(value: string, maxChars: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [value];
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function writeJson(path: string, value: unknown) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
