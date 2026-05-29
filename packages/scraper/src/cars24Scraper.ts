import * as cheerio from "cheerio";
import type { NormalizedImage } from "@cars24/shared";
import { extractImageCandidates } from "./extractImages.js";
import {
  extractCatalogCdpHighlights,
  extractJsonLd,
  extractNextDataOrScriptState,
  extractTitle,
  extractVisibleSpecs,
  normalizeCarFromScrape
} from "./extractMetadata.js";
import { filterRelevantImagesWithHeuristics } from "./filterImages.js";
import { assertResolvedPublicAddress, assertSafePublicUrl } from "./ssrfGuard.js";
import { validateImageCandidate } from "./validateImages.js";
import type { ImageCandidate, ScrapeResult } from "./types.js";

export async function fetchPageHtml(url: string): Promise<string> {
  const safeUrl = assertSafePublicUrl(url);
  await assertResolvedPublicAddress(safeUrl.hostname);
  const response = await fetch(safeUrl.href, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (compatible; Cars24ReelGenerator/0.1; +https://localhost.localdomain)",
      accept: "text/html,application/xhtml+xml"
    },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Cars24 page fetch failed with HTTP ${response.status}`);
  return response.text();
}

export async function scrapeWithPlaywright(
  url: string,
  options: { headless?: boolean; maxImages?: number } = {}
): Promise<{ html: string; networkImages: ImageCandidate[] }> {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: options.headless ?? true });
  const networkImages: ImageCandidate[] = [];
  try {
    const page = await browser.newPage();
    page.on("response", (response) => {
      const responseUrl = response.url();
      const contentType = response.headers()["content-type"] ?? "";
      if (contentType.startsWith("image/") && /\.(jpe?g|png|webp)(\?|$)/i.test(responseUrl)) {
        networkImages.push({ url: responseUrl, source: "network", roleHint: "network image" });
      }
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await page.locator("#CATALOG_CDP_HIGHLIGHTS").first().waitFor({ timeout: 3000 }).catch(() => undefined);
    const html = await page.content();
    return { html, networkImages: networkImages.slice(0, options.maxImages ?? 50) };
  } finally {
    await browser.close();
  }
}

export async function scrapeCars24Url(
  url: string,
  options: { headless?: boolean; maxImages?: number; usePlaywright?: boolean } = {}
): Promise<ScrapeResult> {
  const maxImages = options.maxImages ?? 50;
  const safeUrl = assertSafePublicUrl(url);
  const warnings: ScrapeResult["warnings"] = [];
  let html = "";
  let networkImages: ImageCandidate[] = [];

  try {
    html = await fetchPageHtml(safeUrl.href);
  } catch (error) {
    warnings.push({
      code: "STATIC_FETCH_FAILED",
      message: error instanceof Error ? error.message : "Static fetch failed",
      recoverable: true
    });
  }

  if ((!html || !extractImageCandidates(html, safeUrl.href).length) && options.usePlaywright !== false) {
    try {
      const dynamic = await scrapeWithPlaywright(safeUrl.href, {
        headless: options.headless ?? true,
        maxImages
      });
      html = dynamic.html;
      networkImages = dynamic.networkImages;
    } catch (error) {
      warnings.push({
        code: "PLAYWRIGHT_FAILED",
        message: error instanceof Error ? error.message : "Playwright scrape failed",
        recoverable: true
      });
    }
  }

  if (!html) {
    return {
      images: [],
      rejectedImages: [],
      catalogHighlights: [],
      warnings: [
        ...warnings,
        { code: "NO_HTML", message: "Could not load a public Cars24 page.", recoverable: false }
      ]
    };
  }

  const title = extractTitle(html);
  const jsonLd = extractJsonLd(html);
  const scriptState = extractNextDataOrScriptState(html);
  const highlights = extractCatalogCdpHighlights(html);
  const visibleSpecs = extractVisibleSpecs(html);
  const car = normalizeCarFromScrape({
    url: safeUrl.href,
    title,
    visibleSpecs,
    highlights,
    raw: { jsonLd, scriptStateExcerptCount: scriptState.length }
  });

  const candidates = [...extractImageCandidates(html, safeUrl.href), ...networkImages];
  const { accepted, rejected } = filterRelevantImagesWithHeuristics(candidates, maxImages);
  const validations = await Promise.all(accepted.slice(0, maxImages).map(validateImageCandidate));

  const images: NormalizedImage[] = [];
  const rejectedImages: NormalizedImage[] = rejected.slice(0, maxImages).map((candidate, index) => ({
    id: `scraped-rejected-${index + 1}`,
    url: candidate.url,
    source: "scraped",
    index,
    roleHint: candidate.roleHint,
    status: "rejected",
    rejectionReason: candidate.reason
  }));

  validations.forEach((result, index) => {
    if (result.ok) {
      images.push({
        id: `scraped-${index + 1}`,
        url: result.candidate.url,
        source: "scraped",
        index,
        roleHint: result.candidate.roleHint,
        status: "validated",
        width: result.width,
        height: result.height
      });
    } else {
      rejectedImages.push({
        id: `scraped-rejected-${rejectedImages.length + 1}`,
        url: result.candidate.url,
        source: "scraped",
        index,
        roleHint: result.candidate.roleHint,
        status: "rejected",
        rejectionReason: result.reason
      });
    }
  });

  const $ = cheerio.load(html);
  const hasVehicleLanguage = /car|vehicle|creta|hyundai|maruti|tata|mahindra|honda|toyota|used/i.test(
    $("body").text()
  );
  if (!images.length || !hasVehicleLanguage) {
    warnings.push({
      code: "NO_USABLE_IMAGES",
      message: "No usable vehicle images were found on the supplied page.",
      recoverable: false
    });
  }

  return {
    car,
    images,
    rejectedImages,
    catalogHighlights: highlights,
    warnings,
    raw: { title, visibleSpecs, jsonLdCount: jsonLd.length, scriptStateCount: scriptState.length }
  };
}
