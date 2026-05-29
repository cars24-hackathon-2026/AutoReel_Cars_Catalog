"use client";

import { CheckCircle2, Loader2, Sparkles, UserRound } from "lucide-react";
import { carTitle } from "@/lib/formatters";
import { useReelStore } from "@/store/useReelStore";

export function ChatThread() {
  const { car, intent, resolveError, isResolving, isGenerating, generationSteps, output, warnings } = useReelStore();
  const currentStep = generationSteps.find((step) => step.state === "running")?.label;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-1">
      <AssistantMessage
        body="Send a Cars24 listing URL, or switch to Manual and describe the car in normal language. I will keep the resolved car details and image gallery visible before you generate."
        meta={car ? "Car ready" : "Waiting for input"}
      />
      {intent ? <UserMessage body={intent} /> : null}
      {isResolving ? (
        <AssistantMessage body="Fetching the listing and checking image candidates now." meta="Resolving input" loading />
      ) : resolveError ? (
        <AssistantMessage body={resolveError} meta="Needs review" tone="error" />
      ) : car ? (
        <AssistantMessage body={`Fetched ${carTitle(car)}. The car details are locked in above, and the image gallery is ready at the composer.`} meta="Ready to generate" tone="success" />
      ) : null}
      {isGenerating ? (
        <AssistantMessage body="Your reel is processing in the background. I will notify you when the render finishes." meta={currentStep ?? "Generating"} loading />
      ) : output?.videos[0]?.url ? (
        <AssistantMessage body="Done. Your confirmed reel is ready in the preview panel, and export is now available in the top bar." meta="Reel ready" tone="success" />
      ) : null}
      {warnings.length ? <AssistantMessage body={warnings.slice(-2).join(" ")} meta="AI notes" /> : null}
    </div>
  );
}

function AssistantMessage({
  body,
  meta,
  tone = "default",
  loading = false
}: {
  body: string;
  meta: string;
  tone?: "default" | "success" | "error";
  loading?: boolean;
}) {
  return (
    <div className="flex gap-3">
      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-signal/30 bg-signal/15 text-signal">
        {loading ? <Loader2 className="animate-spin" size={16} /> : tone === "success" ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}
      </div>
      <div className="min-w-0 flex-1 border-b border-white/10 pb-4">
        <p className="whitespace-pre-wrap text-base leading-7 text-ink">{body}</p>
        <p
          className={
            tone === "error"
              ? "mt-2 font-mono text-xs font-bold text-red-300"
              : tone === "success"
                ? "mt-2 font-mono text-xs font-bold text-leaf"
                : "mt-2 font-mono text-xs font-bold text-steel"
          }
        >
          {meta}
        </p>
      </div>
    </div>
  );
}

function UserMessage({ body }: { body: string }) {
  return (
    <div className="flex justify-end">
      <div className="flex max-w-[88%] flex-row-reverse gap-3">
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-surface-high text-ink">
          <UserRound size={16} />
        </div>
        <div className="rounded-2xl rounded-tr-sm border border-white/10 bg-surface-high px-4 py-3 text-ink shadow-lift">
          <p className="break-words text-base leading-6">{body}</p>
          <p className="mt-2 font-mono text-xs font-bold text-steel">Now</p>
        </div>
      </div>
    </div>
  );
}
