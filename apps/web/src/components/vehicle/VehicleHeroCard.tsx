import type { NormalizedCar } from "@cars24/shared";
import { Badge } from "@/components/ui/Badge";
import { carTitle, sourceLabel } from "@/lib/formatters";

export function VehicleHeroCard({ car, topInsight }: { car: NormalizedCar; topInsight: string }) {
  return (
    <div className="rounded-card bg-ink p-5 text-white">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Badge className="border-white/20 bg-white/10 text-white">{sourceLabel(car.source)}</Badge>
          <h2 className="mt-3 text-2xl font-black leading-tight">{carTitle(car)}</h2>
          <p className="mt-1 text-sm font-semibold text-slate-300">
            {[car.price, car.city].filter(Boolean).join(" • ") || "Price and location not listed"}
          </p>
        </div>
      </div>
      <div className="mt-5 rounded-card bg-white/10 p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-signal">Dynamic insight</p>
        <p className="mt-1 text-sm font-bold leading-5">{topInsight}</p>
      </div>
    </div>
  );
}
