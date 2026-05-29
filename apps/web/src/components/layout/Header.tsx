import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-card bg-ink text-signal">
            <Sparkles size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-petrol">Cars24 AI Studio</p>
            <h1 className="text-base font-black text-ink sm:text-xl">Reel Generator</h1>
          </div>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <Badge>Web 4310</Badge>
          <Badge>API 4311</Badge>
        </div>
      </div>
    </header>
  );
}
