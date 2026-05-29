import type { ReactNode } from "react";
import { Card } from "./Card";

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Card className="flex min-h-48 flex-col items-start justify-center gap-3 p-6">
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      <p className="max-w-md text-sm leading-6 text-slate-600">{body}</p>
      {action}
    </Card>
  );
}
