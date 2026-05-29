import type { NormalizedCar, NormalizedImage, ResolveInputRequest, UpsertCarRequest } from "@cars24/shared";
import { NormalizedCarSchema, NormalizedImageSchema } from "@cars24/shared";
import { cleanCarId } from "./contentStore.js";

export function resolveManualInput(
  request: Extract<ResolveInputRequest, { type: "manual" }>
): { car: NormalizedCar; images: NormalizedImage[]; rejectedImages: NormalizedImage[] } {
  return buildManualVehicle({
    carId: `manual-${Date.now()}`,
    request,
    trustSignal: "Manual data confirmed by user"
  });
}

export function resolveUpsertCarInput(params: {
  carId: string;
  request: UpsertCarRequest;
  existing?: { car?: NormalizedCar; images: NormalizedImage[]; rejectedImages: NormalizedImage[] };
}): { car: NormalizedCar; images: NormalizedImage[]; rejectedImages: NormalizedImage[] } {
  const cleanId = cleanCarId(params.carId);
  return buildManualVehicle({
    carId: cleanId,
    request: params.request,
    existing: params.existing,
    trustSignal: "Admin-updated inventory record"
  });
}

function buildManualVehicle(params: {
  carId: string;
  request: Pick<Extract<ResolveInputRequest, { type: "manual" }>, "metadata" | "uploadedImages">;
  existing?: { car?: NormalizedCar; images: NormalizedImage[]; rejectedImages: NormalizedImage[] };
  trustSignal: string;
}) {
  const existingCar = params.existing?.car;
  const metadata = params.request.metadata;
  const car = NormalizedCarSchema.parse({
    ...existingCar,
    id: params.carId,
    source: "manual",
    make: metadata.make ?? existingCar?.make,
    model: metadata.model ?? existingCar?.model,
    variant: metadata.variant ?? existingCar?.variant,
    year: metadata.year ?? existingCar?.year,
    price: metadata.price ?? existingCar?.price,
    city: metadata.city ?? existingCar?.city,
    fuel: metadata.fuel ?? existingCar?.fuel,
    transmission: metadata.transmission ?? existingCar?.transmission,
    odometerKm: metadata.odometerKm ?? existingCar?.odometerKm,
    ownerCount: metadata.ownerCount ?? existingCar?.ownerCount,
    color: metadata.color ?? existingCar?.color,
    highlights: metadata.highlights ?? [],
    features: metadata.features ?? [],
    imperfections: metadata.imperfections ?? [],
    trustSignals: [params.trustSignal]
  });

  const uploadedImages = params.request.uploadedImages ?? [];
  const images = uploadedImages.length
    ? uploadedImages.map((image, index) =>
        NormalizedImageSchema.parse({
          id: `${params.carId}-upload-${index + 1}`,
          url: image.dataUrl,
          source: "upload",
          index,
          roleHint: image.name,
          status: "validated"
        })
      )
    : (params.existing?.images ?? []);

  return { car, images, rejectedImages: params.existing?.rejectedImages ?? [] };
}
