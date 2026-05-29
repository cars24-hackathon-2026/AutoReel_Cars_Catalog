import type { NormalizedCar, RenderResult } from "@cars24/shared";

export function SellingPointsCard({ car, output }: { car: NormalizedCar; output?: RenderResult }) {
  const points =
    output?.plan.sellingPoints.map((point) => `${point.label} (${point.source})`) ??
    [...car.highlights, ...car.features].slice(0, 5);
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">Selling points</h3>
      {points.length ? (
        <div className="space-y-2">
          {points.slice(0, 5).map((point, index) => (
            <div key={`${point}-${index}`} className="rounded-card border border-slate-200 bg-white p-3 text-sm font-semibold text-slate-700">
              {point}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No selling points yet.</p>
      )}
    </div>
  );
}
