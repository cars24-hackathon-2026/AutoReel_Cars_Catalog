import type { NormalizedCar } from "@cars24/shared";

export function TrustSignalsCard({ car }: { car: NormalizedCar }) {
  const signals = car.trustSignals.length ? car.trustSignals : ["No trust signals listed"];
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">Trust signals</h3>
      <div className="flex flex-wrap gap-2">
        {signals.map((signal) => (
          <span key={signal} className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            {signal}
          </span>
        ))}
      </div>
    </div>
  );
}
