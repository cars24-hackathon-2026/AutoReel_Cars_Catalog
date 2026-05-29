export function carTitle(car?: {
  id?: string;
  year?: number;
  make?: string;
  model?: string;
  variant?: string;
}) {
  if (!car) return "No car selected";
  return [car.year, car.make, car.model, car.variant].filter(Boolean).join(" ") || car.id || "Selected car";
}

export function formatKm(value?: number) {
  if (value === undefined) return "Not listed";
  return `${new Intl.NumberFormat("en-IN").format(value)} km`;
}

export function sourceLabel(value?: string) {
  if (value === "mock") return "Mock";
  if (value === "url") return "URL";
  if (value === "manual") return "Manual";
  return "None";
}
