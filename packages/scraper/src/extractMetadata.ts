import * as cheerio from "cheerio";
import type { NormalizedCar } from "@cars24/shared";

export function extractJsonLd(html: string): unknown[] {
  const $ = cheerio.load(html);
  const blocks: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const text = $(el).text();
    try {
      blocks.push(JSON.parse(text));
    } catch {
      // Ignore malformed JSON-LD.
    }
  });
  return blocks;
}

export function extractNextDataOrScriptState(html: string): unknown[] {
  const $ = cheerio.load(html);
  const states: unknown[] = [];
  const nextText = $("#__NEXT_DATA__").text();
  if (nextText) {
    try {
      states.push(JSON.parse(nextText));
    } catch {
      // Ignore.
    }
  }
  $("script").each((_, el) => {
    const text = $(el).text();
    if (!/(vehicle|listing|car|catalog|price|Creta|CARS24)/i.test(text)) return;
    const jsonLike = text.match(/\{[\s\S]{80,}\}/);
    if (!jsonLike) return;
    try {
      states.push(JSON.parse(jsonLike[0]));
    } catch {
      states.push({ scriptTextExcerpt: text.slice(0, 3000) });
    }
  });
  return states;
}

export function extractCatalogCdpHighlights(html: string): string[] {
  const $ = cheerio.load(html);
  const root = $("#CATALOG_CDP_HIGHLIGHTS");
  const source = root.length ? root : $("[id*='HIGHLIGHT'], [class*='highlight'], [class*='Highlight']");
  const texts = new Set<string>();
  source.find("li, p, span, div").each((_, el) => {
    const text = normalizeText($(el).text());
    if (text.length >= 4 && text.length <= 120) texts.add(text);
  });
  const rootText = normalizeText(source.text());
  if (rootText && rootText.length <= 160) texts.add(rootText);
  return [...texts].slice(0, 12);
}

export function extractVisibleSpecs(html: string): Record<string, string> {
  const $ = cheerio.load(html);
  const text = normalizeText($("body").text());
  const specs: Record<string, string> = {};
  const patterns: Array<[keyof NormalizedCar, RegExp]> = [
    ["fuel", /\b(Petrol|Diesel|CNG|Electric|Hybrid)\b/i],
    ["transmission", /\b(Automatic|Manual|AMT|CVT|DCT)\b/i],
    ["city", /\b(New Delhi|Delhi|Mumbai|Bengaluru|Bangalore|Pune|Hyderabad|Chennai|Gurgaon|Noida)\b/i],
    ["price", /(?:Rs\.?|₹)\s?[\d,.]+\s?(?:lakh|lakhs|cr|crore)?/i],
    ["color", /\b(White|Black|Silver|Grey|Gray|Red|Blue|Brown|Green|Beige)\b/i]
  ];
  for (const [key, pattern] of patterns) {
    const match = text.match(pattern);
    if (match) specs[key] = match[0];
  }
  const odo = text.match(/([\d,]{3,7})\s?(?:km|kilometres|kilometers)/i);
  if (odo) specs.odometerKm = odo[1].replace(/,/g, "");
  const year = text.match(/\b(20[0-2]\d|19[8-9]\d)\b/);
  if (year) specs.year = year[1];
  return specs;
}

export function normalizeCarFromScrape(input: {
  url: string;
  title?: string;
  visibleSpecs: Record<string, string>;
  highlights: string[];
  raw?: unknown;
}): NormalizedCar {
  const title = input.title ?? "";
  const year = parseInt(input.visibleSpecs.year ?? title.match(/\b(20[0-2]\d|19[8-9]\d)\b/)?.[1] ?? "", 10);
  const makeModel = title.replace(/\b(20[0-2]\d|19[8-9]\d)\b/g, "").replace(/used|buy|car|cars24/gi, "");
  const words = makeModel.split(/[|\-:,]/)[0]?.trim().split(/\s+/).filter(Boolean) ?? [];
  const idMatch = input.url.match(/(\d{6,})\/?$/);
  return {
    id: idMatch?.[1] ?? `url-${Date.now()}`,
    source: "url",
    url: input.url,
    make: words[0],
    model: words.slice(1, 3).join(" ") || undefined,
    year: Number.isFinite(year) ? year : undefined,
    price: input.visibleSpecs.price,
    city: input.visibleSpecs.city,
    fuel: input.visibleSpecs.fuel,
    transmission: input.visibleSpecs.transmission,
    odometerKm: input.visibleSpecs.odometerKm ? Number(input.visibleSpecs.odometerKm) : undefined,
    color: input.visibleSpecs.color,
    highlights: input.highlights,
    features: [],
    imperfections: [],
    trustSignals: input.highlights.length ? ["Cars24 page highlights extracted"] : [],
    raw: input.raw
  };
}

export function extractTitle(html: string): string | undefined {
  const $ = cheerio.load(html);
  return normalizeText($("h1").first().text()) || normalizeText($("title").text()) || undefined;
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
