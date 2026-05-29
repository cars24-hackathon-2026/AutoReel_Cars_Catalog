"use client";

import { useCallback } from "react";
import { generateReel } from "@/lib/api";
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
      finishGeneration(response);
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
  }, [addNotification, car, failGeneration, finishGeneration, images, options, startGeneration, updateNotification]);

  return {
    canGenerate,
    generate,
    isGenerating,
    output
  };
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
