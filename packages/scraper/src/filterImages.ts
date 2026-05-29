import type { ImageCandidate } from "./types.js";

const BAD_KEYWORDS = [
  "logo",
  "sprite",
  "icon",
  "placeholder",
  "avatar",
  "banner",
  "advert",
  "advertisement",
  "waterfall",
  "landscape",
  "background",
  "loader",
  "transparent",
  "appstore",
  "playstore",
  "curatedpicks",
  "platform-usp",
  "brand/",
  "report",
  "chevron",
  "circle-check",
  "hub-location",
  "zero_worry",
  "homepage"
];

export function filterRelevantImagesWithHeuristics(candidates: ImageCandidate[], maxImages = 50) {
  const accepted: ImageCandidate[] = [];
  const rejected: Array<ImageCandidate & { reason: string }> = [];
  const seenLoose = new Set<string>();

  for (const candidate of candidates) {
    const lower = candidate.url.toLowerCase();
    const bad = BAD_KEYWORDS.find((word) => lower.includes(word));
    if (bad) {
      rejected.push({ ...candidate, reason: `Rejected by URL keyword: ${bad}` });
      continue;
    }
    if (/(^|\/)ads?(\/|\.|-|_)/i.test(lower)) {
      rejected.push({ ...candidate, reason: "Rejected by ad asset path" });
      continue;
    }
    if (!/\.(jpe?g|png|webp)(\?|$)/i.test(candidate.url)) {
      rejected.push({ ...candidate, reason: "Not a supported image file" });
      continue;
    }
    if (/\.(png|webp)(\?|$)/i.test(candidate.url) && !isCarLikely(candidate)) {
      rejected.push({ ...candidate, reason: "Rejected non-photo page asset" });
      continue;
    }
    const loose = lower
      .replace(/\?.*$/, "")
      .replace(/[-_](\d{2,5}x\d{2,5}|\d{2,5})/g, "")
      .replace(/\/+/g, "/");
    if (seenLoose.has(loose)) {
      rejected.push({ ...candidate, reason: "Duplicate image candidate" });
      continue;
    }
    seenLoose.add(loose);
    accepted.push(candidate);
    if (accepted.length >= maxImages) break;
  }

  return {
    accepted: accepted.sort((a, b) => scoreCandidate(b) - scoreCandidate(a)).slice(0, maxImages),
    rejected
  };
}

function isCarLikely(candidate: ImageCandidate) {
  const haystack = `${candidate.url} ${candidate.roleHint ?? ""}`.toLowerCase();
  return /(slot\/\d|front|rear|side|interior|dashboard|cabin|car|vehicle|hyundai|creta|maruti|tata|mahindra|honda|toyota|suv)/i.test(
    haystack
  );
}

function scoreCandidate(candidate: ImageCandidate) {
  const haystack = `${candidate.url} ${candidate.roleHint ?? ""}`.toLowerCase();
  let score = 0;
  if (/\/slot\/\d/i.test(haystack)) score += 20;
  if (/\.(jpe?g)(\?|$)/i.test(candidate.url)) score += 8;
  if (/(front|rear|side|diagonal|interior|dashboard|cabin|roof)/i.test(haystack)) score += 6;
  if (/(hyundai|creta|maruti|tata|mahindra|honda|toyota|suv|petrol|diesel|manual|automatic)/i.test(haystack)) score += 4;
  if (candidate.source === "html" || candidate.source === "srcset") score += 2;
  return score;
}
