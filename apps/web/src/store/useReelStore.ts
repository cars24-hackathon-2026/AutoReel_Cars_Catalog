"use client";

import { create } from "zustand";
import type {
  GenerateOptions,
  GenerateReelResponse,
  JobStatus,
  NormalizedCar,
  NormalizedImage,
  ResolveInputResponse
} from "@cars24/shared";

type StepState = "idle" | "running" | "done" | "warning" | "failed";

export type GenerationStep = {
  label: string;
  state: StepState;
};

const steps = [
  "Resolve input",
  "Validate images",
  "AI curation",
  "Script + timing",
  "Voice generation",
  "Image assets",
  "FFmpeg render",
  "Ready"
];

type ReelStore = {
  car?: NormalizedCar;
  images: NormalizedImage[];
  rejectedImages: NormalizedImage[];
  resolveError?: string;
  warnings: string[];
  output?: GenerateReelResponse;
  isResolving: boolean;
  isGenerating: boolean;
  intent: string;
  options: GenerateOptions;
  generationSteps: GenerationStep[];
  setIntent: (intent: string) => void;
  setOption: <K extends keyof GenerateOptions>(key: K, value: GenerateOptions[K]) => void;
  applyResolve: (response: ResolveInputResponse) => void;
  clearSelection: (message?: string) => void;
  startResolve: () => void;
  stopResolve: () => void;
  startGeneration: () => void;
  applyJobStatus: (job: JobStatus) => void;
  finishGeneration: (response: GenerateReelResponse) => void;
  failGeneration: (message: string) => void;
};

const defaultOptions: GenerateOptions = {
  reelCount: 1,
  durationSec: 15,
  language: "auto",
  reelMode: "product_reel",
  naturalLanguageIntent: "",
  aspectRatio: "9:16",
  audioMode: "voiceover",
  imageAssetMode: "mixed_original_plus_ai_enhanced",
  voiceStrategy: "auto"
};

const idleSteps = () => steps.map((label) => ({ label, state: "idle" as StepState }));

export const useReelStore = create<ReelStore>((set, get) => ({
  images: [],
  rejectedImages: [],
  warnings: [],
  isResolving: false,
  isGenerating: false,
  intent: "",
  options: defaultOptions,
  generationSteps: idleSteps(),
  setIntent: (intent) =>
    set((state) => ({
      intent,
      options: { ...state.options, naturalLanguageIntent: intent }
    })),
  setOption: (key, value) =>
    set((state) => ({
      options: { ...state.options, [key]: value }
    })),
  applyResolve: (response) =>
    set({
      car: response.car,
      images: response.images ?? [],
      rejectedImages: response.rejectedImages ?? [],
      warnings: (response.warnings ?? []).map((warning) => warning.message),
      resolveError: undefined,
      output: undefined,
      isResolving: false,
      generationSteps: [
        { label: "Resolve input", state: "done" },
        { label: "Validate images", state: response.rejectedImages?.length ? "warning" : "done" },
        ...steps.slice(2).map((label) => ({ label, state: "idle" as StepState }))
      ]
    }),
  clearSelection: (message) =>
    set({
      car: undefined,
      images: [],
      rejectedImages: [],
      output: undefined,
      warnings: [],
      resolveError: message,
      isResolving: false,
      isGenerating: false,
      generationSteps: idleSteps()
    }),
  startResolve: () =>
    set({
      isResolving: true,
      resolveError: undefined,
      output: undefined,
      generationSteps: [{ label: "Resolve input", state: "running" }, ...steps.slice(1).map((label) => ({ label, state: "idle" as StepState }))]
    }),
  stopResolve: () => set({ isResolving: false }),
  startGeneration: () =>
    set({
      isGenerating: true,
      output: undefined,
      generationSteps: steps.map((label, index) => ({
        label,
        state: index < 2 ? "done" : index === 2 ? "running" : "idle"
      }))
    }),
  applyJobStatus: (job) =>
    set((state) => ({
      isGenerating: job.status === "queued" || job.status === "running",
      output: job.requestId
        ? {
            jobId: job.jobId,
            requestId: job.requestId,
            status: job.status,
            videos: job.videos,
            warnings: job.warnings
          }
        : state.output,
      warnings: job.warnings.map((warning) => warning.message),
      generationSteps: stepsForJob(job)
    })),
  finishGeneration: (response) =>
    set({
      isGenerating: false,
      output: response,
      warnings: [...get().warnings, ...response.warnings.map((warning) => warning.message)],
      generationSteps: steps.map((label) => ({ label, state: "done" }))
    }),
  failGeneration: (message) =>
    set({
      isGenerating: false,
      warnings: [...get().warnings, message],
      generationSteps: steps.map((label, index) => ({
        label,
        state: index < 2 ? "done" : index === 2 ? "failed" : "idle"
      }))
    })
}));

function stepsForJob(job: JobStatus): GenerationStep[] {
  if (job.status === "done") return steps.map((label) => ({ label, state: "done" }));
  if (job.status === "failed") {
    const failedIndex = Math.max(2, steps.indexOf(job.step ?? "AI curation"));
    return steps.map((label, index) => ({
      label,
      state: index < failedIndex ? "done" : index === failedIndex ? "failed" : "idle"
    }));
  }
  const activeIndex = Math.max(2, steps.indexOf(job.step ?? "AI curation"));
  return steps.map((label, index) => ({
    label,
    state: index < activeIndex ? "done" : index === activeIndex ? "running" : "idle"
  }));
}
