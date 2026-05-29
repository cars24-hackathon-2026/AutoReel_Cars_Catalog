"use client";

import { ChangeEvent, useMemo, useState } from "react";
import { CheckCircle2, UploadCloud } from "lucide-react";
import { resolveInput } from "@/lib/api";
import { useReelStore } from "@/store/useReelStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";

type ManualForm = {
  make: string;
  model: string;
  variant: string;
  year: string;
  price: string;
  city: string;
  fuel: string;
  transmission: string;
  odometerKm: string;
  ownerCount: string;
  color: string;
  highlights: string;
  imperfections: string;
};

type SafeMime = "image/jpeg" | "image/png" | "image/webp" | "image/svg+xml";

export function ModeAwarePromptBox() {
  const [form, setForm] = useState<ManualForm>({
    make: "",
    model: "",
    variant: "",
    year: "",
    price: "",
    city: "",
    fuel: "",
    transmission: "",
    odometerKm: "",
    ownerCount: "",
    color: "",
    highlights: "",
    imperfections: ""
  });
  const [files, setFiles] = useState<Array<{ name: string; mimeType: SafeMime; dataUrl: string }>>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { startResolve, applyResolve, clearSelection, isResolving } = useReelStore();

  const canReview = files.length > 0 && (form.make || form.model);
  const summary = useMemo(
    () => [form.year, form.make, form.model, form.variant, form.price, form.city].filter(Boolean).join(" • "),
    [form]
  );

  function update<K extends keyof ManualForm>(key: K, value: ManualForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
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

  async function confirmManual() {
    setConfirmOpen(false);
    startResolve();
    try {
      const response = await resolveInput({
        type: "manual",
        metadata: {
          make: form.make || undefined,
          model: form.model || undefined,
          variant: form.variant || undefined,
          year: form.year ? Number(form.year) : undefined,
          price: form.price || undefined,
          city: form.city || undefined,
          fuel: form.fuel || undefined,
          transmission: form.transmission || undefined,
          odometerKm: form.odometerKm ? Number(form.odometerKm) : undefined,
          ownerCount: form.ownerCount ? Number(form.ownerCount) : undefined,
          color: form.color || undefined,
          highlights: splitLines(form.highlights),
          features: splitLines(form.highlights),
          imperfections: splitLines(form.imperfections)
        },
        uploadedImages: files
      });
      applyResolve(response);
    } catch (error) {
      clearSelection(error instanceof Error ? error.message : "Manual input could not be resolved.");
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-ink">Manual upload</h2>
          <p className="text-sm text-slate-600">Confirm the metadata before it becomes the selected car.</p>
        </div>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-card border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-ink transition hover:border-petrol">
          <UploadCloud size={18} />
          Photos
          <input className="sr-only" type="file" multiple accept="image/*" onChange={handleFiles} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {([
          ["make", "Make"],
          ["model", "Model"],
          ["variant", "Variant"],
          ["year", "Year"],
          ["price", "Price"],
          ["city", "City"],
          ["fuel", "Fuel"],
          ["transmission", "Transmission"],
          ["odometerKm", "Odometer km"],
          ["ownerCount", "Owner count"],
          ["color", "Color"]
        ] as Array<[keyof ManualForm, string]>).map(([key, label]) => (
          <label key={key} className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
            {label}
            <Input value={form[key]} onChange={(event) => update(key, event.target.value)} />
          </label>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
          Highlights / features
          <Textarea rows={4} value={form.highlights} onChange={(event) => update("highlights", event.target.value)} />
        </label>
        <label className="space-y-1 text-xs font-bold uppercase tracking-wide text-slate-500">
          Imperfections
          <Textarea rows={4} value={form.imperfections} onChange={(event) => update("imperfections", event.target.value)} />
        </label>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-slate-600">{files.length} image{files.length === 1 ? "" : "s"} loaded</p>
        <Button disabled={!canReview || isResolving} onClick={() => setConfirmOpen(true)} icon={<CheckCircle2 size={18} />}>
          Review and confirm
        </Button>
      </div>
      <Modal open={confirmOpen} title="Confirm manual data" onClose={() => setConfirmOpen(false)}>
        <div className="space-y-4">
          <p className="text-lg font-bold text-ink">{summary || "Manual vehicle"}</p>
          <p className="text-sm text-slate-600">
            {files.length} uploaded images will be used. Please confirm these details are accurate before generation.
          </p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {Object.entries(form)
              .filter(([, value]) => value)
              .slice(0, 12)
              .map(([key, value]) => (
                <div key={key} className="rounded-card bg-slate-50 p-3">
                  <span className="block text-xs font-bold uppercase text-slate-500">{key}</span>
                  <span className="font-semibold text-ink">{value}</span>
                </div>
              ))}
          </div>
          <Button onClick={confirmManual}>Confirm selected car</Button>
        </div>
      </Modal>
    </Card>
  );
}

function splitLines(value: string) {
  return value
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeMime(value: string): SafeMime {
  if (value === "image/png" || value === "image/webp" || value === "image/svg+xml") return value;
  return "image/jpeg";
}
