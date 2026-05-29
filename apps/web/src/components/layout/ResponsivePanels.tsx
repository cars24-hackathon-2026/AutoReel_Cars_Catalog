import type { ReactNode } from "react";

export function ResponsivePanels({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_430px]">
      <div className="min-w-0 space-y-5">{main}</div>
      <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-auto lg:pr-1">
        {side}
      </aside>
    </div>
  );
}
