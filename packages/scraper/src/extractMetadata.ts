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
    ["price", /(?:\bRs\.?|\bINR|₹)\s*[\d,]+(?:\.\d+)?\s*(?:lakh|lakhs|cr|crore)?/i],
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
  const jsonLdCar = findJsonLdCar(input.raw);
  const title = input.title ?? "";
  const jsonName = stringFrom(jsonLdCar?.name);
  const jsonBrand = stringFrom(asRecord(jsonLdCar?.brand).name);
  const jsonModel = stringFrom(jsonLdCar?.model);
  const jsonYear = numberFrom(jsonLdCar?.vehicleModelDate);
  const year = firstNumber(
    jsonYear,
    parseInt(input.visibleSpecs.year ?? title.match(/\b(20[0-2]\d|19[8-9]\d)\b/)?.[1] ?? "", 10)
  );
  const titleForName = jsonName || title;
  const makeModel = titleForName
    .replace(/\b(20[0-2]\d|19[8-9]\d)\b/g, "")
    .replace(/\b(used|buy|car|cars24)\b/gi, "");
  const words = makeModel.split(/[|\-:,]/)[0]?.trim().split(/\s+/).filter(Boolean) ?? [];
  const make = jsonBrand || words[0];
  const model = jsonModel || words.slice(1, 3).join(" ") || undefined;
  const variant = extractVariant({ name: jsonName, make, model, year });
  const idMatch = input.url.match(/(\d{6,})\/?$/);
  return {
    id: idMatch?.[1] ?? `url-${Date.now()}`,
    source: "url",
    url: input.url,
    make,
    model,
    variant,
    year: Number.isFinite(year) ? year : undefined,
    price: formatInrPrice(numberFrom(asRecord(jsonLdCar?.offers).price)) ?? input.visibleSpecs.price,
    city: input.visibleSpecs.city,
    fuel: stringFrom(jsonLdCar?.fuelType) || input.visibleSpecs.fuel,
    transmission: normalizeTransmission(stringFrom(jsonLdCar?.vehicleTransmission) || input.visibleSpecs.transmission),
    odometerKm:
      numberFrom(asRecord(jsonLdCar?.mileageFromOdometer).value) ??
      (input.visibleSpecs.odometerKm ? Number(input.visibleSpecs.odometerKm) : undefined),
    color: input.visibleSpecs.color,
    highlights: input.highlights,
    features: buildJsonLdFeatures(jsonLdCar),
    imperfections: [],
    trustSignals: [
      ...(jsonLdCar ? ["Cars24 structured listing data extracted"] : []),
      ...(input.highlights.length ? ["Cars24 page highlights extracted"] : [])
    ],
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

function findJsonLdCar(raw: unknown): Record<string, unknown> | undefined {
  const root = asRecord(raw);
  const jsonLd = Array.isArray(root.jsonLd) ? root.jsonLd : Array.isArray(raw) ? raw : [];
  const flattened = flatten(jsonLd);
  const car = flattened.find((item) => {
    const record = asRecord(item);
    const type = record["@type"];
    if (Array.isArray(type)) return type.some((entry) => String(entry).toLowerCase() === "car");
    return String(type ?? "").toLowerCase() === "car";
  });
  return car ? asRecord(car) : undefined;
}

function flatten(items: unknown[]): unknown[] {
  const result: unknown[] = [];
  for (const item of items) {
    if (Array.isArray(item)) result.push(...flatten(item));
    else result.push(item);
  }
  return result;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function stringFrom(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? normalizeText(value) : undefined;
}

function numberFrom(value: unknown): number | undefined {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/,/g, "")) : NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
}

function firstNumber(...values: Array<number | undefined>) {
  return values.find((value) => typeof value === "number" && Number.isFinite(value));
}

function normalizeTransmission(value?: string): string | undefined {
  if (!value) return undefined;
  const match = value.match(/\b(Automatic|Manual|AMT|CVT|DCT)\b/i);
  return match ? match[1] : value;
}

function formatInrPrice(value?: number): string | undefined {
  if (!value) return undefined;
  if (value >= 10_000_000) return `Rs ${(value / 10_000_000).toFixed(2).replace(/\.00$/, "")} crore`;
  if (value >= 100_000) return `Rs ${(value / 100_000).toFixed(2).replace(/\.00$/, "")} lakh`;
  return `Rs ${Math.round(value).toLocaleString("en-IN")}`;
}

function extractVariant(input: {
  name?: string;
  make?: string;
  model?: string;
  year?: number;
}): string | undefined {
  if (!input.name) return undefined;
  let value = input.name;
  if (input.year) value = value.replace(String(input.year), "");
  if (input.make) value = value.replace(new RegExp(`\\b${escapeRegex(input.make)}\\b`, "i"), "");
  if (input.model) value = value.replace(new RegExp(`\\b${escapeRegex(input.model)}\\b`, "i"), "");
  value = value.replace(/\b(used|car|cars24)\b/gi, "").replace(/\s+/g, " ").trim();
  return value || undefined;
}

function buildJsonLdFeatures(car?: Record<string, unknown>): string[] {
  if (!car) return [];
  return [
    stringFrom(car.bodyType) ? `${stringFrom(car.bodyType)} body style` : "",
    stringFrom(car.fuelType) ? `${stringFrom(car.fuelType)} fuel type` : "",
    normalizeTransmission(stringFrom(car.vehicleTransmission))
      ? `${normalizeTransmission(stringFrom(car.vehicleTransmission))} transmission`
      : ""
  ].filter(Boolean);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
