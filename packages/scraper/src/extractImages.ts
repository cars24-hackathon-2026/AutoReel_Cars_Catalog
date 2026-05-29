import * as cheerio from "cheerio";
import type { CheerioAPI } from "cheerio";
import type { ImageCandidate } from "./types.js";

const IMAGE_URL_RE = /https?:\/\/[^"'()\s\\]+?\.(?:jpe?g|png|webp)(?:\?[^"'()\s\\]*)?/gi;
const CSS_URL_RE = /url\(["']?([^"')]+)["']?\)/gi;

export function extractImageCandidates(html: string, baseUrl: string): ImageCandidate[] {
  const $ = cheerio.load(html);
  const candidates: ImageCandidate[] = [];
  collectFromImgTags($, baseUrl, candidates);
  collectFromSourceTags($, baseUrl, candidates);
  collectFromBackgrounds($, baseUrl, candidates);
  collectFromRawText(html, baseUrl, candidates);
  return dedupeCandidates(candidates);
}

function collectFromImgTags($: CheerioAPI, baseUrl: string, out: ImageCandidate[]) {
  $("img").each((_, el) => {
    const attrs = el.attribs ?? {};
    const roleHint = [attrs.alt, attrs.title, attrs["aria-label"]].filter(Boolean).join(" ");
    for (const key of ["src", "data-src", "data-original", "data-lazy-src", "data-actualsrc"]) {
      addCandidate(attrs[key], baseUrl, out, "html", roleHint);
    }
    parseSrcset(attrs.srcset, baseUrl, out, roleHint);
    parseSrcset(attrs["data-srcset"], baseUrl, out, roleHint);
  });
}

function collectFromSourceTags($: CheerioAPI, baseUrl: string, out: ImageCandidate[]) {
  $("source").each((_, el) => {
    const attrs = el.attribs ?? {};
    parseSrcset(attrs.srcset, baseUrl, out, attrs.media);
  });
}

function collectFromBackgrounds($: CheerioAPI, baseUrl: string, out: ImageCandidate[]) {
  $("[style]").each((_, el) => {
    const style = el.attribs?.style ?? "";
    let match: RegExpExecArray | null;
    while ((match = CSS_URL_RE.exec(style))) {
      addCandidate(match[1], baseUrl, out, "css", "css background image");
    }
  });
}

function collectFromRawText(html: string, baseUrl: string, out: ImageCandidate[]) {
  let match: RegExpExecArray | null;
  while ((match = IMAGE_URL_RE.exec(html))) {
    addCandidate(match[0].replace(/\\u002F/g, "/").replace(/\\/g, ""), baseUrl, out, "json", "script image");
  }
}

function parseSrcset(srcset: string | undefined, baseUrl: string, out: ImageCandidate[], roleHint?: string) {
  if (!srcset) return;
  const entries = srcset.split(",").map((entry) => entry.trim().split(/\s+/)[0]);
  for (const entry of entries) addCandidate(entry, baseUrl, out, "srcset", roleHint);
}

function addCandidate(
  maybeUrl: string | undefined,
  baseUrl: string,
  out: ImageCandidate[],
  source: ImageCandidate["source"],
  roleHint?: string
) {
  if (!maybeUrl) return;
  const cleaned = maybeUrl.trim().replace(/&amp;/g, "&");
  if (!cleaned || cleaned.startsWith("data:")) return;
  try {
    const url = new URL(cleaned, baseUrl);
    if (!/\.(jpe?g|png|webp)(\?|$)/i.test(url.href)) return;
    out.push({ url: preferHighResolutionUrl(url).href, source, roleHint });
  } catch {
    // Ignore malformed image URLs.
  }
}

function preferHighResolutionUrl(url: URL): URL {
  if (!/cars24\.com/i.test(url.hostname)) return url;
  if (url.searchParams.has("w") || url.searchParams.has("width")) {
    url.searchParams.set("w", "1400");
    url.searchParams.delete("width");
  }
  if (url.searchParams.has("h") || url.searchParams.has("height")) {
    url.searchParams.set("h", "900");
    url.searchParams.delete("height");
  }
  return url;
}

function dedupeCandidates(candidates: ImageCandidate[]): ImageCandidate[] {
  const seen = new Set<string>();
  const result: ImageCandidate[] = [];
  for (const candidate of candidates) {
    const key = normalizeImageUrl(candidate.url);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(candidate);
  }
  return result;
}

function normalizeImageUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete("w");
    parsed.searchParams.delete("width");
    parsed.searchParams.delete("h");
    parsed.searchParams.delete("height");
    return parsed.href;
  } catch {
    return url;
  }
}
