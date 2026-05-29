import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import type { NormalizedCar, NormalizedImage } from "@cars24/shared";
import { NormalizedCarSchema, NormalizedImageSchema } from "@cars24/shared";

type MockCatalogFile = {
  car: NormalizedCar;
  images: Array<{
    id: string;
    asset: string;
    width?: number;
    height?: number;
    roleHint?: string;
    status: "validated" | "rejected";
    rejectionReason?: string;
  }>;
};

export async function loadMockCar(params: {
  repoRoot: string;
  publicBaseUrl: string;
  carId: string;
}): Promise<{ car: NormalizedCar; images: NormalizedImage[]; rejectedImages: NormalizedImage[] } | undefined> {
  const cleanId = params.carId.replace(/^@/, "");
  const filePath = join(params.repoRoot, "data", "mock-erp", `${cleanId}.json`);
  let raw: MockCatalogFile;
  try {
    raw = JSON.parse(await readFile(filePath, "utf8")) as MockCatalogFile;
  } catch {
    return undefined;
  }
  const car = NormalizedCarSchema.parse({ ...raw.car, id: cleanId, source: "mock" });
  const images: NormalizedImage[] = [];
  const rejectedImages: NormalizedImage[] = [];
  raw.images.forEach((image, index) => {
    const assetName = basename(image.asset);
    const normalized = NormalizedImageSchema.parse({
      id: image.id,
      url: `${params.publicBaseUrl.replace(/\/$/, "")}/mock-assets/${assetName}`,
      localPath: resolve(params.repoRoot, "data", "mock-erp", "assets", assetName),
      width: image.width,
      height: image.height,
      source: "mock",
      index,
      roleHint: image.roleHint,
      status: image.status === "validated" ? "validated" : "rejected",
      rejectionReason: image.rejectionReason
    });
    if (normalized.status === "validated") images.push(normalized);
    else rejectedImages.push(normalized);
  });
  return { car, images, rejectedImages };
}
