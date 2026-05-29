"use client";

import { FormEvent } from "react";
import { Link2, Loader2, Send, WandSparkles } from "lucide-react";
import { motion } from "framer-motion";
import { resolveInput } from "@/lib/api";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Textarea";
import { IntentChips } from "./IntentChips";

export function ChatComposer() {
  const {
    intent,
    setIntent,
    options,
    startResolve,
    applyResolve,
    clearSelection,
    stopResolve,
    isResolving,
    setOption
  } = useReelStore();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = intent.trim();
    if (!text) return;
    const parsedDuration = text.match(/\b(10|15|20|25|30)\s?s\b/i)?.[1];
    if (parsedDuration) setOption("durationSec", Number(parsedDuration) as typeof options.durationSec);
    if (/hinglish/i.test(text)) setOption("language", "hinglish");
    else if (/hindi|हिंदी/i.test(text)) setOption("language", "hi");
    else if (/english/i.test(text)) setOption("language", "en");
    if (/influencer|walkthrough/i.test(text)) setOption("reelMode", "influencer_walkthrough");
    else if (/premium|showroom/i.test(text)) setOption("reelMode", "premium_showroom");
    else if (/family/i.test(text)) setOption("reelMode", "family_practicality");
    else if (/budget|value/i.test(text)) setOption("reelMode", "budget_value_buyer");

    const carId = text.match(/@(\d{4,})/)?.[1];
    const url = text.match(/https?:\/\/\S+/)?.[0];
    if (!carId && !url) return;
    startResolve();
    try {
      const response = await resolveInput(carId ? { type: "carId", carId } : { type: "url", url: url! });
      applyResolve(response);
    } catch (error) {
      clearSelection(error instanceof Error ? error.message : "Could not resolve input.");
    } finally {
      stopResolve();
    }
  }

  return (
    <Card id="create" className="overflow-hidden">
      <form onSubmit={submit} className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-petrol">
              <WandSparkles size={17} />
              {modeText(options.reelMode)}
            </div>
            <h2 className="mt-1 text-2xl font-black text-ink">Create a buyer-ready reel</h2>
          </div>
          <div className="hidden rounded-card bg-warm px-3 py-2 text-xs font-bold text-slate-700 sm:block">
            Default: 1 reel • 15s
          </div>
        </div>
        <Textarea
          value={intent}
          onChange={(event) => setIntent(event.target.value)}
          rows={4}
          placeholder="Make a 15s Hinglish influencer-style reel for @11403695190"
          aria-label="Car ID, Cars24 URL, or reel intent"
        />
        <IntentChips options={options} intent={intent} />
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" disabled={isResolving} icon={isResolving ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}>
            Resolve input
          </Button>
          <Button
            type="button"
            variant="secondary"
            icon={<Link2 size={18} />}
            onClick={() => setIntent("https://www.cars24.com/buy-used-hyundai-creta-2018-cars-new-delhi-11403695190/")}
          >
            Try URL
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIntent("Make a premium 15s Hinglish reel for @11403695190")}
          >
            Try mock ID
          </Button>
        </div>
      </form>
      <motion.div layout className="h-1 bg-gradient-to-r from-signal via-petrol to-leaf" />
    </Card>
  );
}

function modeText(mode: string) {
  return mode
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}
