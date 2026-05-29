"use client";

import { ChangeEvent, useMemo, useState } from "react";
import { CheckCircle2, FileText, ImagePlus, Loader2, Sparkles } from "lucide-react";
import { resolveInput, upsertCar } from "@/lib/api";
import { extractDocumentText } from "@/lib/documentExtract";
import { extractVehicleDetails } from "@/lib/manualVehicleExtract";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";

type SafeMime = "image/jpeg" | "image/png" | "image/webp" | "image/svg+xml";

export function ModeAwarePromptBox() {
  const [carId, setCarId] = useState("");
  const [details, setDetails] = useState("");
  const [docName, setDocName] = useState("");
  const [docText, setDocText] = useState("");
  const [docError, setDocError] = useState("");
  const [files, setFiles] = useState<Array<{ name: string; mimeType: SafeMime; dataUrl: string }>>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { startResolve, applyResolve, clearSelection, isResolving, setIntent } = useReelStore();

  const extracted = useMemo(() => extractVehicleDetails(`${details}\n${docText}`), [details, docText]);
  const canReview = files.length > 0 && (details.trim() || docText.trim());
  const summary = [extracted.year, extracted.make, extracted.model, extracted.variant, extracted.price, extracted.city].filter(Boolean).join(" / ");

  async function handleImages(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []).slice(0, 50);
    const loaded = await Promise.all(
      selected.map(
        (file) =>
          new Promise<{ name: string; mimeType: SafeMime; dataUrl: string }>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                name: file.name,
                mimeType: normalizeMime(file.type),
                dataUrl: String(reader.result)
              });
            reader.readAsDataURL(file);
          })
      )
    );
    setFiles(loaded);
  }

  async function handleDoc(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setDocError("");
    setDocName(file.name);
    try {
      const text = await extractDocumentText(file);
      setDocText(text.slice(0, 12000));
    } catch (error) {
      setDocText("");
      setDocError(error instanceof Error ? error.message : "Could not extract this document.");
    }
  }

  async function confirmManual() {
    setConfirmOpen(false);
    const cleanCarId = carId.trim().replace(/^@/, "");
    setIntent(cleanCarId ? `@${cleanCarId} ${details || docText.slice(0, 180)}` : details || docText.slice(0, 220));
    startResolve();
    try {
      const payload = {
        metadata: {
          make: extracted.make,
          model: extracted.model,
          variant: extracted.variant,
          year: extracted.year,
          price: extracted.price,
          city: extracted.city,
          fuel: extracted.fuel,
          transmission: extracted.transmission,
          odometerKm: extracted.odometerKm,
          ownerCount: extracted.ownerCount,
          color: extracted.color,
          highlights: extracted.highlights,
          features: extracted.highlights,
          imperfections: extracted.imperfections
        },
        uploadedImages: files
      };
      const response = cleanCarId
        ? await upsertCar(cleanCarId, payload)
        : await resolveInput({
            type: "manual",
            ...payload
          });
      applyResolve(response);
    } catch (error) {
      clearSelection(error instanceof Error ? error.message : "Manual input could not be resolved.");
    }
  }

  return (
    <Card id="manual" className="space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-signal">
            <Sparkles size={18} />
            <h2 className="text-lg font-black text-ink">Manual intake</h2>
          </div>
          <p className="mt-1 text-sm leading-5 text-steel">Describe the car in plain language. Optionally attach one small document and car photos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-card border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold text-ink transition hover:border-signal/50 hover:bg-white/10">
            <ImagePlus size={17} />
            Photos
            <input className="sr-only" type="file" multiple accept="image/*" onChange={handleImages} />
          </label>
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-card border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold text-ink transition hover:border-signal/50 hover:bg-white/10">
            <FileText size={17} />
            Spec doc
            <input className="sr-only" type="file" accept=".txt,.csv,.pdf,.docx,.xlsx,.pptx,application/pdf,text/plain,text/csv" onChange={handleDoc} />
          </label>
        </div>
      </div>

      <Textarea
        rows={5}
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        placeholder="Example: 2020 Hyundai Creta SX petrol automatic, 42,000 km, second owner, white, in Delhi, Rs 9.8 lakh. Highlights: sunroof, touchscreen, alloys. Issues: small bumper scratch."
      />

      <label className="block space-y-1 text-xs font-bold uppercase tracking-wide text-steel">
        Car ID for saved update
        <Input value={carId} onChange={(event) => setCarId(event.target.value)} placeholder="Example: DEMO123 or 11403695190" />
      </label>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="rounded-card border border-white/10 bg-black/10 p-3">
          <p className="font-mono text-xs font-bold uppercase tracking-wide text-steel">Extracted preview</p>
          <p className="mt-2 text-sm font-bold text-ink">{summary || "Add details or attach a readable document."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[extracted.fuel, extracted.transmission, extracted.odometerKm ? `${extracted.odometerKm.toLocaleString("en-IN")} km` : undefined, extracted.color]
              .filter(Boolean)
              .map((item) => (
                <span key={String(item)} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-xs font-bold text-steel">
                  {item}
                </span>
              ))}
          </div>
        </div>
        <div className="rounded-card border border-white/10 bg-black/10 p-3">
          <p className="font-mono text-xs font-bold uppercase tracking-wide text-steel">Attachments</p>
          <p className="mt-2 text-sm font-semibold text-ink">{files.length} photo{files.length === 1 ? "" : "s"} selected</p>
          <p className="mt-1 truncate text-sm text-steel">{docName || "No document attached"}</p>
          {docError ? <p className="mt-2 text-sm font-semibold text-red-200">{docError}</p> : null}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-steel">One document, up to 5 MB. PDF, DOCX, XLSX, PPTX, CSV, or TXT.</p>
        <Button disabled={!canReview || isResolving} onClick={() => setConfirmOpen(true)} icon={isResolving ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />}>
          Review extracted data
        </Button>
      </div>

      <Modal open={confirmOpen} title="Confirm manual data" onClose={() => setConfirmOpen(false)}>
        <div className="space-y-4">
          <p className="text-lg font-bold text-ink">{summary || "Manual vehicle"}</p>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {Object.entries(extracted)
              .filter(([, value]) => (Array.isArray(value) ? value.length : value))
              .map(([key, value]) => (
                <div key={key} className="rounded-card bg-white/5 p-3">
                  <span className="block text-xs font-bold uppercase text-steel">{key}</span>
                  <span className="font-semibold text-ink">{Array.isArray(value) ? value.join(", ") : String(value)}</span>
                </div>
              ))}
          </div>
          {carId.trim() ? (
            <div className="rounded-card bg-white/5 p-3 text-sm">
              <span className="block text-xs font-bold uppercase text-steel">carId</span>
              <span className="font-semibold text-ink">{carId.trim().replace(/^@/, "")}</span>
            </div>
          ) : null}
          <Button onClick={confirmManual}>Use this car</Button>
        </div>
      </Modal>
    </Card>
  );
}

function normalizeMime(value: string): SafeMime {
  if (value === "image/png" || value === "image/webp" || value === "image/svg+xml") return value;
  return "image/jpeg";
}
