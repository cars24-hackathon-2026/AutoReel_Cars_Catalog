"use client";

import { useCallback } from "react";
import type { GenerateReelResponse, JobStatus } from "@cars24/shared";
import { generateReel, getGenerationJob } from "@/lib/api";
import { carTitle } from "@/lib/formatters";
import { useReelStore } from "@/store/useReelStore";
import { useUiStore } from "@/store/useUiStore";

export function useGenerateReelAction() {
  const {
    car,
    images,
    options,
    isGenerating,
    output,
    startGeneration,
    applyJobStatus,
    finishGeneration,
    failGeneration
  } = useReelStore();
  const canGenerate = Boolean(car && images.length);
  const { addNotification, updateNotification } = useUiStore();

  const generate = useCallback(async () => {
    if (!car || !images.length) return;
    const title = carTitle(car);
    const notificationId = addNotification({
      title,
      body: "Reel submitted for processing.",
      state: "processing"
    });
    notify("Reel submitted", `${title} is processing.`);
    startGeneration();
    try {
      const response = await generateReel({
        inputSource: car.source,
        car,
        images,
        options
      });
      applyJobStatus({
        jobId: response.jobId,
        requestId: response.requestId,
        status: response.status,
        progress: 0,
        step: "Queued",
        videos: response.videos,
        warnings: response.warnings
      });
      const finalJob = await pollGenerationJob(response.jobId, applyJobStatus);
      if (finalJob.status === "failed") {
        throw new Error(finalJob.error || "Generation failed.");
      }
      finishGeneration(jobToResponse(finalJob, response.requestId));
      updateNotification(notificationId, {
        body: "Reel is ready to preview and export.",
        state: "done"
      });
      notify("Reel ready", `${title} is ready.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Generation failed.";
      failGeneration(message);
      updateNotification(notificationId, {
        body: message,
        state: "error"
      });
      notify("Reel failed", message);
    }
  }, [addNotification, applyJobStatus, car, failGeneration, finishGeneration, images, options, startGeneration, updateNotification]);

  return {
    canGenerate,
    generate,
    isGenerating,
    output
  };
}

async function pollGenerationJob(jobId: string, onStatus: (job: JobStatus) => void) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    await delay(attempt < 2 ? 600 : 1500);
    const job = await getGenerationJob(jobId);
    onStatus(job);
    if (job.status === "done" || job.status === "failed") return job;
  }
  throw new Error("Generation is still running. Check the job endpoint for the latest status.");
}

function jobToResponse(job: JobStatus, fallbackRequestId: string): GenerateReelResponse {
  return {
    jobId: job.jobId,
    requestId: job.requestId ?? fallbackRequestId,
    status: job.status,
    videos: job.videos,
    warnings: job.warnings
  };
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function notify(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body });
    return;
  }
  if (Notification.permission === "default") {
    Notification.requestPermission().then((permission) => {
      if (permission === "granted") new Notification(title, { body });
    });
  }
}
