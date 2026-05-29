import type { NormalizedCar } from "@cars24/shared";
import { formatKm } from "@/lib/formatters";

export function VehicleSpecsGrid({ car }: { car: NormalizedCar }) {
  const specs = [
    ["Year", car.year ?? car.registrationYear ?? "Not listed"],
    ["Fuel", car.fuel ?? "Not listed"],
    ["Transmission", car.transmission ?? "Not listed"],
    ["Odometer", formatKm(car.odometerKm)],
    ["Owner", car.ownerCount !== undefined ? `${car.ownerCount}` : "Not listed"],
    ["Color", car.color ?? "Not listed"]
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {specs.map(([label, value]) => (
        <div key={label} className="rounded-card border border-slate-200 bg-slate-50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 text-sm font-black text-ink">{value}</p>
        </div>
      ))}
    </div>
  );
}
