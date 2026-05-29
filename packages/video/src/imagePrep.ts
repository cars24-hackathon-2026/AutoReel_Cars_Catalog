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
  if (params.image?.source === "generated") {
    const overlay = Buffer.from(createOverlaySvg(params.scene, params.carLabel, true));
    await sharp(source, { failOn: "none", animated: false })
      .resize(WIDTH, HEIGHT, { fit: "cover", position: "attention" })
      .composite([{ input: overlay, left: 0, top: 0 }])
      .jpeg({ quality: 96, mozjpeg: true })
      .toFile(params.outputPath);
    return;
  }

  const foreground = await sharp(source, { failOn: "none", animated: false })
    .resize({ width: 1010, height: 880, fit: "inside", withoutEnlargement: false })
    .png()
    .toBuffer();
  const background = await sharp(source, { failOn: "none", animated: false })
    .resize(WIDTH, HEIGHT, { fit: "cover" })
    .blur(36)
    .modulate({ brightness: 1.22, saturation: 0.24 })
    .png()
    .toBuffer();
  const foregroundMeta = await sharp(foreground).metadata();
  const left = Math.round((WIDTH - (foregroundMeta.width ?? 980)) / 2);
  const top = Math.round(params.scene.type === "interior" ? 770 : 820);
  const overlay = Buffer.from(createOverlaySvg(params.scene, params.carLabel, false));

  await sharp({
    create: {
      width: WIDTH,
      height: HEIGHT,
      channels: 4,
      background: "#f6f3ed"
    }
  })
    .composite([
      { input: background, left: 0, top: 0 },
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
            <defs>
              <linearGradient id="wash" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#ffffff" stop-opacity="0.96"/>
                <stop offset="0.58" stop-color="#f7f5ef" stop-opacity="0.76"/>
                <stop offset="1" stop-color="#d7d2c7" stop-opacity="0.88"/>
              </linearGradient>
              <radialGradient id="stage" cx="50%" cy="70%" r="50%">
                <stop offset="0" stop-color="#ffffff" stop-opacity="0.7"/>
                <stop offset="1" stop-color="#d9d5cc" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="100%" height="100%" fill="url(#wash)"/>
            <circle cx="540" cy="1280" r="520" fill="url(#stage)"/>
            <path d="M760 -40 L1120 -40 L620 780 L500 780 Z" fill="#ffffff" opacity="0.34"/>
            <path d="M930 -20 L1110 -20 L690 700 L635 700 Z" fill="#ffffff" opacity="0.46"/>
            <g opacity="0.2" fill="#9ca3af">
              ${Array.from({ length: 8 }, (_, row) =>
                Array.from({ length: 8 }, (_, col) => `<circle cx="${760 + col * 24}" cy="${470 + row * 24}" r="2.5"/>`).join("")
              ).join("")}
            </g>
            <ellipse cx="540" cy="1430" rx="470" ry="78" fill="#0f172a" opacity="0.16"/>
          </svg>`
        ),
        left: 0,
        top: 0
      },
      { input: foreground, left, top },
      { input: overlay, left: 0, top: 0 }
    ])
    .jpeg({ quality: 96, mozjpeg: true })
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
    const response = await fetch(preferHighResolutionUrl(image.url), { signal: AbortSignal.timeout(12000) });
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

function createOverlaySvg(scene: ReelPlan["scenes"][number], subtitle: string, generated: boolean): string {
  const title = scene.overlayText || "Ready to drive";
  const badge = generated ? "OPENAI SCENE" : labelForScene(scene.type);
  const titleBlock = fitTextBlock(title, {
    uppercase: true,
    maxWidth: 760,
    maxLines: 2,
    maxFontSize: 104,
    minFontSize: 62,
    widthFactor: 0.61
  });
  const subBlock = fitTextBlock(subtitle, {
    maxWidth: 690,
    maxLines: 2,
    maxFontSize: 38,
    minFontSize: 26,
    widthFactor: 0.54
  });
  const calloutTitle = fitTextBlock(title, {
    maxWidth: 250,
    maxLines: 2,
    maxFontSize: 25,
    minFontSize: 17,
    widthFactor: 0.56
  });
  const calloutBody = fitTextBlock(scene.subtitleText || subtitle, {
    maxWidth: 250,
    maxLines: 2,
    maxFontSize: 19,
    minFontSize: 14,
    widthFactor: 0.52
  });
  const titleTspans = tspans(titleBlock.lines, { x: 76, fontSize: titleBlock.fontSize, lineGap: 1.08 });
  const subTspans = tspans(subBlock.lines, { x: 78, fontSize: subBlock.fontSize, lineGap: 1.18 });
  const calloutTitleTspans = tspans(calloutTitle.lines, { x: 786, fontSize: calloutTitle.fontSize, lineGap: 1.12 });
  const calloutBodyTspans = tspans(calloutBody.lines, { x: 786, fontSize: calloutBody.fontSize, lineGap: 1.1 });
  const underlineY = Math.round(366 + titleBlock.lines.length * titleBlock.fontSize * 1.08 + 28);
  const subtitleY = underlineY + 82;
  const badgeWidth = Math.min(450, Math.max(260, badge.length * 19 + 92));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#0f172a" flood-opacity="0.16"/>
      </filter>
      <clipPath id="calloutClip"><rect x="650" y="638" width="360" height="136" rx="20"/></clipPath>
    </defs>
    <rect x="72" y="176" width="${badgeWidth}" height="58" rx="29" fill="#fffaf0" stroke="#d6a93a" stroke-width="2"/>
    <text x="124" y="216" font-family="Arial, sans-serif" font-size="27" font-weight="900" fill="#c59a2c">*</text>
    <text x="166" y="216" font-family="Arial, sans-serif" font-size="27" font-weight="900" fill="#c59a2c">${escapeXml(badge)}</text>
    <text x="76" y="366" font-family="Arial Black, Arial, sans-serif" font-size="${titleBlock.fontSize}" font-style="italic" font-weight="900" fill="#101820" letter-spacing="0">${titleTspans}</text>
    <path d="M78 ${underlineY} L388 ${underlineY} L360 ${underlineY + 12} L78 ${underlineY + 12} Z" fill="#d0a23a"/>
    <text x="78" y="${subtitleY}" font-family="Arial, sans-serif" font-size="${subBlock.fontSize}" font-weight="600" fill="#2f3338">${subTspans}</text>
    <g filter="url(#softShadow)">
      <rect x="650" y="638" width="360" height="136" rx="20" fill="#0d1b2a" stroke="#d6a93a" stroke-width="2"/>
      <line x1="758" y1="674" x2="758" y2="738" stroke="#d6a93a" stroke-width="2" opacity="0.7"/>
      <circle cx="710" cy="706" r="34" fill="none" stroke="#d6a93a" stroke-width="4"/>
      <g clip-path="url(#calloutClip)">
        <text x="786" y="690" font-family="Arial, sans-serif" font-size="${calloutTitle.fontSize}" font-weight="900" fill="#ffffff">${calloutTitleTspans}</text>
        <text x="786" y="${calloutTitle.lines.length > 1 ? 738 : 730}" font-family="Arial, sans-serif" font-size="${calloutBody.fontSize}" font-weight="500" fill="#e2e8f0">${calloutBodyTspans}</text>
      </g>
    </g>
    <path d="M840 774 L796 920" stroke="#d6a93a" stroke-width="3" opacity="0.78"/>
  </svg>`;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tspans(lines: string[], input: { x: number; fontSize: number; lineGap: number }) {
  return lines
    .map(
      (line, index) =>
        `<tspan x="${input.x}" dy="${index === 0 ? 0 : Math.round(input.fontSize * input.lineGap)}">${escapeXml(
          line
        )}</tspan>`
    )
    .join("");
}

function fitTextBlock(
  value: string,
  input: {
    maxWidth: number;
    maxLines: number;
    maxFontSize: number;
    minFontSize: number;
    widthFactor: number;
    uppercase?: boolean;
  }
) {
  const text = normalizeTextForSvg(input.uppercase ? value.toUpperCase() : value);
  for (let fontSize = input.maxFontSize; fontSize >= input.minFontSize; fontSize -= 2) {
    const lines = wrapByWidth(text, input.maxWidth, fontSize, input.widthFactor);
    if (lines.length <= input.maxLines) return { lines, fontSize };
  }
  const lines = wrapByWidth(text, input.maxWidth, input.minFontSize, input.widthFactor).slice(0, input.maxLines);
  if (lines.length) {
    lines[lines.length - 1] = truncateToWidth(lines[lines.length - 1] ?? "", input.maxWidth, input.minFontSize, input.widthFactor);
  }
  return { lines: lines.length ? lines : [""], fontSize: input.minFontSize };
}

function wrapByWidth(value: string, maxWidth: number, fontSize: number, widthFactor: number) {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const safeWord = measureText(word, fontSize, widthFactor) > maxWidth ? truncateToWidth(word, maxWidth, fontSize, widthFactor) : word;
    const next = current ? `${current} ${safeWord}` : safeWord;
    if (measureText(next, fontSize, widthFactor) > maxWidth && current) {
      lines.push(current);
      current = safeWord;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncateToWidth(value: string, maxWidth: number, fontSize: number, widthFactor: number) {
  let output = value.trim();
  while (output.length > 3 && measureText(`${output}...`, fontSize, widthFactor) > maxWidth) {
    output = output.slice(0, -1).trimEnd();
  }
  return output.length < value.trim().length ? `${output}...` : output;
}

function measureText(value: string, fontSize: number, widthFactor: number) {
  return value.length * fontSize * widthFactor;
}

function normalizeTextForSvg(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function labelForScene(type: ReelPlan["scenes"][number]["type"]) {
  if (type === "hook" || type === "cover") return "TOP PICK";
  if (type === "feature") return "BEST FEATURE";
  if (type === "interior") return "CABIN VIEW";
  if (type === "cta" || type === "end_card") return "NEXT STEP";
  return "AI REEL";
}

function preferHighResolutionUrl(value: string) {
  try {
    const url = new URL(value);
    if (/cars24\.com/i.test(url.hostname)) {
      if (url.searchParams.has("w") || url.searchParams.has("width")) {
        url.searchParams.set("w", "1400");
        url.searchParams.delete("width");
      }
      if (url.searchParams.has("h") || url.searchParams.has("height")) {
        url.searchParams.set("h", "900");
        url.searchParams.delete("height");
      }
    }
    return url.href;
  } catch {
    return value;
  }
}

export async function writeJson(path: string, value: unknown) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
