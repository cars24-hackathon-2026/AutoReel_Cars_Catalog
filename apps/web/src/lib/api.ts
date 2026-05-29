import type {
  GeneratedContentListResponse,
  GenerateReelRequest,
  GenerateReelResponse,
  JobStatus,
  ResolveInputRequest,
  ResolveInputResponse,
  UpsertCarRequest
} from "@cars24/shared";

type ManualMetadata = Extract<ResolveInputRequest, { type: "manual" }>["metadata"];

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4311";

async function parseJson(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const warning = data?.warnings?.[0]?.message || data?.error || `HTTP ${response.status}`;
    throw new Error(warning);
  }
  return data;
}

export async function resolveInput(payload: ResolveInputRequest): Promise<ResolveInputResponse> {
  const response = await fetch(`${API_BASE}/api/resolve-input`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  return parseJson(response);
}

export async function generateReel(payload: GenerateReelRequest): Promise<GenerateReelResponse> {
  const response = await fetch(`${API_BASE}/api/generate-reel`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  return parseJson(response);
}

export async function upsertCar(carId: string, payload: UpsertCarRequest): Promise<ResolveInputResponse> {
  const response = await fetch(`${API_BASE}/api/cars/${encodeURIComponent(carId)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  return parseJson(response);
}

export async function getGenerationJob(jobId: string): Promise<JobStatus> {
  const response = await fetch(`${API_BASE}/api/jobs/${encodeURIComponent(jobId)}`);
  return parseJson(response);
}

export async function getGeneratedContent(carId: string): Promise<GeneratedContentListResponse> {
  const response = await fetch(`${API_BASE}/api/cars/${encodeURIComponent(carId)}/generated-content`);
  return parseJson(response);
}

export async function extractManualDetails(text: string): Promise<{ metadata: Partial<ManualMetadata>; source: "openai" | "fallback" }> {
  const response = await fetch(`${API_BASE}/api/extract-manual`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text })
  });
  return parseJson(response);
}
