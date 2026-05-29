"use client";

import { CarFront } from "lucide-react";
import { useReelStore } from "@/store/useReelStore";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { VehicleHeroCard } from "./VehicleHeroCard";
import { SellingPointsCard } from "./SellingPointsCard";
import { TrustSignalsCard } from "./TrustSignalsCard";
import { VehicleSpecsGrid } from "./VehicleSpecsGrid";

export function VehiclePanel() {
  const { car, output, resolveError } = useReelStore();
  if (!car) {
    return (
      <EmptyState
        title={resolveError ? "Car ID not found" : "No car selected"}
        body={resolveError || "Resolve a mock ERP ID, confirm a manual upload, or paste a public Cars24 listing URL."}
      />
    );
  }
  const topInsight =
    car.highlights[0] ||
    output?.videos[0]?.plan.sellingPoints[0]?.label ||
    [car.fuel, car.transmission, car.city].filter(Boolean).join(" • ") ||
    "AI hero shot will be selected from validated photos.";
  return (
    <Card className="space-y-5 p-4">
      <div className="flex items-center gap-2">
        <CarFront size={18} className="text-petrol" />
        <h2 className="text-lg font-black text-ink">Vehicle</h2>
      </div>
      <VehicleHeroCard car={car} topInsight={topInsight} />
      <VehicleSpecsGrid car={car} />
      <SellingPointsCard car={car} output={output?.videos[0]} />
      <TrustSignalsCard car={car} />
    </Card>
  );
}
