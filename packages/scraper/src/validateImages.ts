import type { ImageCandidate } from "./types.js";

export async function validateImageCandidate(candidate: ImageCandidate): Promise<
  | { ok: true; candidate: ImageCandidate; width?: number; height?: number }
  | { ok: false; candidate: ImageCandidate; reason: string }
> {
  try {
    const response = await fetch(candidate.url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(8000)
    });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok) return { ok: false, candidate, reason: `HTTP ${response.status}` };
    if (!contentType.startsWith("image/")) {
      return { ok: false, candidate, reason: `Non-image content type: ${contentType || "unknown"}` };
    }
    const length = Number(response.headers.get("content-length") ?? "0");
    if (length > 0 && length < 8_000) {
      return { ok: false, candidate, reason: "Image too small to be a useful car photo" };
    }
    return { ok: true, candidate };
  } catch (error) {
    return {
      ok: false,
      candidate,
      reason: error instanceof Error ? error.message : "Image validation failed"
    };
  }
}
