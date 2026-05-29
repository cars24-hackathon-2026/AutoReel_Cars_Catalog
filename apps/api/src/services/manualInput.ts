import type { NormalizedCar, NormalizedImage, ResolveInputRequest } from "@cars24/shared";
import { NormalizedCarSchema, NormalizedImageSchema } from "@cars24/shared";

export function resolveManualInput(
  request: Extract<ResolveInputRequest, { type: "manual" }>
): { car: NormalizedCar; images: NormalizedImage[]; rejectedImages: NormalizedImage[] } {
  const metadata = request.metadata;
  const car = NormalizedCarSchema.parse({
    id: `manual-${Date.now()}`,
    source: "manual",
    make: metadata.make,
    model: metadata.model,
    variant: metadata.variant,
    year: metadata.year,
    price: metadata.price,
    city: metadata.city,
    fuel: metadata.fuel,
    transmission: metadata.transmission,
    odometerKm: metadata.odometerKm,
    ownerCount: metadata.ownerCount,
    color: metadata.color,
    highlights: metadata.highlights ?? [],
    features: metadata.features ?? [],
    imperfections: metadata.imperfections ?? [],
    trustSignals: ["Manual data confirmed by user"]
  });

  const images = request.uploadedImages.map((image, index) =>
    NormalizedImageSchema.parse({
      id: `upload-${index + 1}`,
      url: image.dataUrl,
      source: "upload",
      index,
      roleHint: image.name,
      status: "validated"
    })
  );

  return { car, images, rejectedImages: [] };
}
