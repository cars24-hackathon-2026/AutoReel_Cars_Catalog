const makes = [
  "Maruti",
  "Hyundai",
  "Honda",
  "Toyota",
  "Tata",
  "Mahindra",
  "Kia",
  "MG",
  "Skoda",
  "Volkswagen",
  "Renault",
  "Nissan",
  "Ford",
  "Jeep",
  "Mercedes",
  "BMW",
  "Audi"
];

export type ExtractedManualVehicle = {
  make?: string;
  model?: string;
  variant?: string;
  year?: number;
  price?: string;
  city?: string;
  fuel?: string;
  transmission?: string;
  odometerKm?: number;
  ownerCount?: number;
  color?: string;
  highlights: string[];
  imperfections: string[];
};

export function extractVehicleDetails(input: string): ExtractedManualVehicle {
  const text = input.replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  const year = numberMatch(text.match(/\b(19\d{2}|20\d{2})\b/)?.[1]);
  const make = findMake(text);
  const makeIndex = make ? lower.indexOf(make.toLowerCase()) : -1;
  const afterMake = makeIndex >= 0 ? text.slice(makeIndex + make!.length).trim() : "";
  const tokens = afterMake.split(/\s+/).filter(Boolean);
  const model = cleanToken(tokens[0]);
  const variant = extractVariant(text, make, model);
  const price = text.match(/(?:rs\.?|inr|₹)\s*([\d,.]+(?:\s*(?:lakh|lac|cr|crore))?)/i)?.[0]?.replace(/^inr/i, "Rs");
  const odometerKm = parseKm(text);
  const ownerCount = numberMatch(text.match(/\b(\d+)(?:st|nd|rd|th)?\s+owner\b/i)?.[1]);
  const fuel = text.match(/\b(petrol|diesel|cng|electric|ev|hybrid)\b/i)?.[1];
  const transmission = text.match(/\b(automatic|manual|amt|dct|cvt)\b/i)?.[1];
  const color = text.match(/\b(white|black|silver|grey|gray|red|blue|brown|gold|green|orange)\b/i)?.[1];
  const city = extractCity(text);
  const highlights = extractList(text, /(features?|highlights?|selling points?)[:\-]\s*([^.;]+)/i);
  const imperfections = extractList(text, /(issues?|imperfections?|dents?|scratches?)[:\-]\s*([^.;]+)/i);

  return {
    make,
    model,
    variant,
    year,
    price,
    city,
    fuel: normalizeWord(fuel),
    transmission: normalizeWord(transmission),
    odometerKm,
    ownerCount,
    color: normalizeWord(color),
    highlights: highlights.length ? highlights : inferHighlights(text),
    imperfections
  };
}

function findMake(text: string) {
  return makes.find((make) => new RegExp(`\\b${escapeRegExp(make)}\\b`, "i").test(text));
}

function extractVariant(text: string, make?: string, model?: string) {
  if (!make || !model) return undefined;
  const match = text.match(new RegExp(`${escapeRegExp(make)}\\s+${escapeRegExp(model)}\\s+([^,.\\n]{2,48})`, "i"))?.[1];
  if (!match) return undefined;
  return match
    .replace(/\b(19\d{2}|20\d{2}|petrol|diesel|cng|automatic|manual|amt|dct|cvt|rs|inr|lakh|lac|km)\b.*$/i, "")
    .trim() || undefined;
}

function parseKm(text: string) {
  const value = text.match(/\b([\d,.]+)\s*(?:km|kms|kilometers)\b/i)?.[1];
  if (!value) return undefined;
  return Number(value.replace(/[,.]/g, "")) || undefined;
}

function extractCity(text: string) {
  const city = text.match(/\b(?:in|at|city)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})\b/)?.[1];
  return city?.replace(/\b(with|and|for|price|rs)\b.*$/i, "").trim();
}

function extractList(text: string, pattern: RegExp) {
  const value = text.match(pattern)?.[2];
  if (!value) return [];
  return value
    .split(/,| and |\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function inferHighlights(text: string) {
  return [
    text.match(/\bsunroof\b/i)?.[0],
    text.match(/\btouchscreen\b/i)?.[0],
    text.match(/\balloy wheels?\b/i)?.[0],
    text.match(/\brear camera\b/i)?.[0],
    text.match(/\bcruise control\b/i)?.[0]
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => normalizeWord(value)!);
}

function cleanToken(value?: string) {
  return value?.replace(/[^a-z0-9-]/gi, "").trim() || undefined;
}

function numberMatch(value?: string) {
  return value ? Number(value) || undefined : undefined;
}

function normalizeWord(value?: string) {
  if (!value) return undefined;
  return value
    .split(/\s+/)
    .map((part) => part[0]?.toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
