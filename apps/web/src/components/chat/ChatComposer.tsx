"use client";

import { ChangeEvent, FormEvent, type ReactNode, useRef, useState } from "react";
import type { GenerateOptions, ResolveInputRequest } from "@cars24/shared";
import { Clock3, ImagePlus, Link2, ListOrdered, Loader2, Paperclip, Sparkles, SquarePen, Volume2, VolumeX, X } from "lucide-react";
import { extractManualDetails, resolveInput, upsertCar } from "@/lib/api";
import { extractDocumentText } from "@/lib/documentExtract";
import { extractVehicleDetails, type ExtractedManualVehicle } from "@/lib/manualVehicleExtract";
import { cn } from "@/lib/cn";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

type InputMode = "url" | "manual";
type ManualMetadata = Extract<ResolveInputRequest, { type: "manual" }>["metadata"];
type ManualImage = Extract<ResolveInputRequest, { type: "manual" }>["uploadedImages"][number];

export function ChatComposer() {
  const [mode, setMode] = useState<InputMode>("url");
  const [carId, setCarId] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [attachmentError, setAttachmentError] = useState<string>();
  const fileInputRef = useRef<HTMLInputElement>(null);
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
    if (!text && !docFile) {
      clearSelection(mode === "manual" ? "Describe the car or attach one document with vehicle details." : "Paste one Cars24 listing URL, then confirm.");
      return;
    }
    syncOptionsFromText(text, setOption, options);

    if (mode === "url") {
      const url = text.match(/^https?:\/\/\S+$/i)?.[0];
      if (!url) {
        clearSelection("URL mode expects one Cars24 listing URL. Paste the URL, then confirm.");
        return;
      }
      startResolve();
      try {
        const response = await resolveInput({ type: "url", url });
        applyResolve(response);
      } catch (error) {
        clearSelection(error instanceof Error ? error.message : "Could not resolve input.");
      } finally {
        stopResolve();
      }
      return;
    }

    if (!imageFiles.length) {
      clearSelection("Manual mode needs at least one vehicle photo so the reel has visuals.");
      return;
    }

    startResolve();
    try {
      const documentText = docFile ? await extractDocumentText(docFile) : "";
      const combinedText = [text, documentText].filter(Boolean).join("\n\n").slice(0, 30000);
      let extracted = extractVehicleDetails(combinedText);
      try {
        const ai = await extractManualDetails(combinedText);
        extracted = mergeExtractedDetails(extracted, ai.metadata);
      } catch {
        // The local extractor keeps manual intake usable when the AI endpoint is offline.
      }
      const uploadedImages = await Promise.all(imageFiles.map(toManualImage));
      const payload = {
        metadata: toManualMetadata(extracted),
        uploadedImages
      };
      const cleanCarId = carId.trim().replace(/^@/, "");
      const response = cleanCarId
        ? await upsertCar(cleanCarId, payload)
        : await resolveInput({
            type: "manual",
            ...payload
          });
      applyResolve(response);
    } catch (error) {
      clearSelection(error instanceof Error ? error.message : "Could not resolve input.");
    } finally {
      stopResolve();
    }
  }

  return (
    <Card id="create" className="p-3 shadow-lift">
      <form onSubmit={submit} className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 px-1">
          <ModeButton active={mode === "url"} onClick={() => setMode("url")} icon={<Link2 size={16} />}>
            URL
          </ModeButton>
          <ModeButton active={mode === "manual"} onClick={() => setMode("manual")} icon={<SquarePen size={16} />}>
            Manual
          </ModeButton>
          <div className="flex-1" />
          <label className="min-w-[174px]">
            <span className="sr-only">Reel mode</span>
            <Select
              value={options.reelMode}
              onChange={(event) => setOption("reelMode", event.target.value as typeof options.reelMode)}
              className="h-10 py-0 font-mono text-xs font-black text-ink"
            >
              <option value="product_reel">Product reel</option>
              <option value="car_story">Car story</option>
              <option value="influencer_walkthrough">Influencer walkthrough</option>
              <option value="lifestyle_composite">Lifestyle composite</option>
              <option value="premium_showroom">Premium showroom</option>
              <option value="budget_value_buyer">Budget value</option>
              <option value="family_practicality">Family practicality</option>
            </Select>
          </label>
          <label className="min-w-[132px]">
            <span className="sr-only">Language</span>
            <Select
              value={options.language}
              onChange={(event) => setOption("language", event.target.value as typeof options.language)}
              className="h-10 py-0 font-mono text-xs font-black text-ink"
            >
              <option value="auto">Auto language</option>
              <option value="hinglish">Auto Hinglish</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </Select>
          </label>
        </div>

        <Textarea
          value={intent}
          onChange={(event) => setIntent(event.target.value)}
          rows={3}
          placeholder={mode === "url" ? "Paste one Cars24 listing URL..." : "Describe the car naturally. You can attach photos and one small doc, PDF, Excel, or PPT."}
          aria-label={mode === "url" ? "Cars24 URL" : "Manual vehicle description"}
          className="min-h-[92px] border-white/10 bg-surface/70 px-3 py-3 text-base focus:shadow-none"
        />
        {mode === "manual" ? (
          <Input
            value={carId}
            onChange={(event) => setCarId(event.target.value)}
            placeholder="Optional saved car ID, e.g. DEMO123"
            aria-label="Saved car ID for admin update"
            className="border-white/10 bg-surface/70 font-mono text-sm"
          />
        ) : null}
        {(imageFiles.length || docFile || attachmentError) ? (
          <div className="flex flex-wrap items-center gap-2 px-1 text-xs font-bold">
            {imageFiles.length ? (
              <Chip onRemove={() => setImageFiles([])}>
                <ImagePlus size={14} /> {imageFiles.length} photo{imageFiles.length > 1 ? "s" : ""}
              </Chip>
            ) : null}
            {docFile ? (
              <Chip onRemove={() => setDocFile(null)}>
                <Paperclip size={14} /> {docFile.name}
              </Chip>
            ) : null}
            {attachmentError ? <span className="rounded-card border border-red-400/35 bg-red-500/10 px-3 py-1.5 text-red-500">{attachmentError}</span> : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 px-2 pb-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-steel">
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept="image/jpeg,image/png,image/webp,image/svg+xml,.txt,.csv,.tsv,.pdf,.docx,.xlsx,.pptx"
              onChange={handleFiles}
            />
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-card border border-white/10 bg-white/5 transition hover:bg-white/10 hover:text-ink"
              onClick={() => {
                setMode("manual");
                fileInputRef.current?.click();
              }}
              aria-label="Attach files"
              title="Attach photos or one document"
            >
              <Paperclip size={20} />
            </button>
            <label className="inline-flex h-11 items-center gap-1 rounded-card border border-white/10 bg-white/5 px-2 font-mono text-xs font-bold transition hover:bg-white/10 hover:text-ink">
              <Clock3 size={16} />
              <Select
                value={options.durationSec}
                onChange={(event) => setOption("durationSec", Number(event.target.value) as typeof options.durationSec)}
                className="h-8 w-[70px] border-0 bg-transparent p-0 text-xs"
              >
                {[10, 15, 20, 25, 30].map((duration) => (
                  <option key={duration} value={duration}>
                    {duration}s
                  </option>
                ))}
              </Select>
            </label>
            <label className="inline-flex h-11 items-center gap-1 rounded-card border border-white/10 bg-white/5 px-2 font-mono text-xs font-bold transition hover:bg-white/10 hover:text-ink">
              <ListOrdered size={16} />
              <Select
                value={options.reelCount}
                onChange={(event) => setOption("reelCount", Number(event.target.value) as typeof options.reelCount)}
                className="h-8 w-[86px] border-0 bg-transparent p-0 text-xs"
              >
                {[1, 2, 3, 4].map((count) => (
                  <option key={count} value={count}>
                    {count} reel{count > 1 ? "s" : ""}
                  </option>
                ))}
              </Select>
            </label>
            <button
              type="button"
              className="inline-flex h-11 items-center gap-2 rounded-card border border-white/10 bg-white/5 px-3 font-mono text-xs font-bold transition hover:bg-white/10 hover:text-ink"
              onClick={() => setOption("audioMode", options.audioMode === "voiceover" ? "silent" : "voiceover")}
            >
              {options.audioMode === "voiceover" ? <Volume2 size={17} /> : <VolumeX size={17} />}
              Voice
            </button>
          </div>
          <Button
            type="submit"
            disabled={isResolving}
            className="bg-[#ffd333] text-[#161200] shadow-[0_18px_40px_rgba(255,211,51,0.22)] hover:bg-[#ffe066]"
            icon={isResolving ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
          >
            {isResolving ? "Fetching..." : "Confirm"}
          </Button>
        </div>
      </form>
    </Card>
  );

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    setAttachmentError(undefined);
    if (!files.length) return;
    setMode("manual");
    const nextImages = files.filter((file) => file.type.startsWith("image/"));
    const nextDocs = files.filter((file) => !file.type.startsWith("image/"));
    if (nextDocs.length > 1 || (nextDocs.length && docFile)) {
      setAttachmentError("Use one document at a time.");
    }
    if (nextDocs[0]) setDocFile(nextDocs[0]);
    if (nextImages.length) setImageFiles((current) => [...current, ...nextImages].slice(0, 50));
    event.target.value = "";
  }
}

function ModeButton({
  active,
  children,
  icon,
  onClick
}: {
  active: boolean;
  children: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-card border px-4 font-mono text-sm font-black transition",
        active
          ? "border-[#ffd333] bg-[#ffd333]/12 text-ink shadow-[0_0_0_1px_rgba(255,211,51,0.18)]"
          : "border-white/10 bg-white/5 text-steel hover:bg-white/10 hover:text-ink"
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function Chip({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-card border border-white/10 bg-white/5 px-3 py-1.5 text-steel">
      <span className="inline-flex min-w-0 items-center gap-1 truncate">{children}</span>
      <button type="button" className="text-steel hover:text-ink" onClick={onRemove} aria-label="Remove attachment">
        <X size={14} />
      </button>
    </span>
  );
}

function toManualMetadata(input: ExtractedManualVehicle): ManualMetadata {
  return {
    make: input.make,
    model: input.model,
    variant: input.variant,
    year: input.year,
    price: input.price,
    city: input.city,
    fuel: input.fuel,
    transmission: input.transmission,
    odometerKm: input.odometerKm,
    ownerCount: input.ownerCount,
    color: input.color,
    highlights: input.highlights ?? [],
    features: input.highlights ?? [],
    imperfections: input.imperfections ?? []
  };
}

function mergeExtractedDetails(fallback: ExtractedManualVehicle, ai: Partial<ManualMetadata>): ExtractedManualVehicle {
  return {
    ...fallback,
    ...ai,
    highlights: mergeList(ai.highlights ?? ai.features, fallback.highlights),
    imperfections: mergeList(ai.imperfections, fallback.imperfections)
  };
}

function mergeList(primary?: string[], fallback?: string[]) {
  return Array.from(new Set([...(primary ?? []), ...(fallback ?? [])].filter(Boolean))).slice(0, 8);
}

async function toManualImage(file: File): Promise<ManualImage> {
  if (!["image/jpeg", "image/png", "image/webp", "image/svg+xml"].includes(file.type)) {
    throw new Error("Use JPG, PNG, WebP, or SVG photos.");
  }
  return {
    name: file.name,
    mimeType: file.type as ManualImage["mimeType"],
    dataUrl: await readAsDataUrl(file)
  };
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read attachment."));
    reader.readAsDataURL(file);
  });
}

export function syncOptionsFromText(
  text: string,
  setOption: <K extends keyof GenerateOptions>(key: K, value: GenerateOptions[K]) => void,
  options: GenerateOptions
) {
  const parsedDuration = text.match(/\b(10|15|20|25|30)\s?s\b/i)?.[1];
  if (parsedDuration) setOption("durationSec", Number(parsedDuration) as typeof options.durationSec);
  if (/hinglish/i.test(text)) setOption("language", "hinglish");
  else if (/hindi/i.test(text)) setOption("language", "hi");
  else if (/english/i.test(text)) setOption("language", "en");
  if (/influencer|walkthrough/i.test(text)) setOption("reelMode", "influencer_walkthrough");
  else if (/premium|showroom/i.test(text)) setOption("reelMode", "premium_showroom");
  else if (/family/i.test(text)) setOption("reelMode", "family_practicality");
  else if (/budget|value/i.test(text)) setOption("reelMode", "budget_value_buyer");
}
