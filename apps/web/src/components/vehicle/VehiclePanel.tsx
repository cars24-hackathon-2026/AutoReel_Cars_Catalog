"use client";

import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { carTitle, formatKm } from "@/lib/formatters";
import { useReelStore } from "@/store/useReelStore";

export function VehiclePanel() {
  const { car, output, resolveError } = useReelStore();
  if (!car) {
    return (
      <EmptyState
        title={resolveError ? "Input needs review" : "No car selected"}
        body={resolveError || "Paste a Cars24 URL, or use Manual to describe a car and attach photos."}
      />
    );
  }

  const feature =
    car.features[0] ||
    car.highlights[0] ||
    output?.videos[0]?.plan.sellingPoints[0]?.label ||
    "Ready";
  const chips = [car.price, formatKm(car.odometerKm), car.fuel, car.transmission, feature].filter(Boolean);

  return (
    <Card className="relative overflow-hidden p-5">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-signal/10 via-transparent to-transparent" />
      <div className="relative flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-black leading-tight text-ink sm:text-3xl">{carTitle(car)}</h2>
            <p className="mt-1 text-base text-steel">{[car.variant, car.city].filter(Boolean).join(" / ") || "Vehicle details ready"}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-black/20 px-3 py-1 font-mono text-xs font-bold text-signal">
            <CheckCircle2 size={15} /> Ready
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {chips.slice(0, 5).map((chip, index) => (
            <span
              key={`${chip}-${index}`}
              className="rounded-card border border-white/20 bg-black/20 px-3 py-1.5 font-mono text-xs font-bold text-ink last:border-signal/40 last:bg-signal/10 last:text-signal"
            >
              {chip}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
