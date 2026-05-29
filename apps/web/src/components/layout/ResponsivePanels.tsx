import type { ReactNode } from "react";

export function ResponsivePanels({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid h-full min-h-0 gap-0 pt-3 lg:grid-cols-[minmax(0,1fr)_minmax(390px,45vw)]">
      <section className="min-h-0 min-w-0 border-white/5 px-4 sm:px-5 lg:h-full lg:border-r">
        <div className="mx-auto h-full max-w-[900px]">{main}</div>
      </section>
      <aside className="min-h-0 min-w-0 border-t border-white/5 bg-surface/35 px-4 py-4 backdrop-blur-md sm:px-5 lg:h-full lg:border-t-0">
        {side}
      </aside>
    </div>
  );
}
