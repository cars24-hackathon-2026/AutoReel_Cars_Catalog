import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { NormalizedCar, NormalizedImage, ReelPlan, RenderResult } from "@cars24/shared";
import { DemoContentStore } from "./contentStore.js";

describe("DemoContentStore", () => {
  it("upserts and updates saved cars", () => {
    const store = createStore();
    const first = store.upsertCar({
      car: car("DEMO123", "Creta"),
      images: [image("front", 0)],
      rejectedImages: []
    });
    expect(first.car?.model).toBe("Creta");
    expect(first.images).toHaveLength(1);

    const updated = store.upsertCar({
      car: car("DEMO123", "City"),
      images: [image("side", 0), image("interior", 1)],
      rejectedImages: []
    });
    expect(updated.car?.model).toBe("City");
    expect(store.getCar("DEMO123")?.images).toHaveLength(2);
    store.close();
  });

  it("persists generated content after reopening the database", () => {
    const dbPath = tempDbPath();
    const first = new DemoContentStore(dbPath);
    first.upsertCar({ car: car("DEMO123", "Creta"), images: [image("front", 0)], rejectedImages: [] });
    first.createGenerationJob({
      jobId: "job-1",
      requestId: "req-1",
      carId: "DEMO123",
      status: "running",
      progress: 0.5,
      videos: [],
      warnings: []
    });
    first.saveGeneratedContent({
      carId: "DEMO123",
      jobId: "job-1",
      requestId: "req-1",
      video: render("req-1"),
      warnings: []
    });
    first.close();

    const reopened = new DemoContentStore(dbPath);
    const content = reopened.listGeneratedContent("DEMO123", true);
    expect(content.car?.id).toBe("DEMO123");
    expect(content.items).toHaveLength(1);
    expect(content.items[0]?.videoUrl).toContain("/media/req-1/final.mp4");
    expect(content.items[0]?.plan?.requestId).toBe("req-1");
    reopened.close();
  });
});

function createStore() {
  return new DemoContentStore(tempDbPath());
}

function tempDbPath() {
  return join(mkdtempSync(join(tmpdir(), "cars24-demo-store-")), "content.sqlite");
}

function car(id: string, model: string): NormalizedCar {
  return {
    id,
    source: "manual",
    make: "Hyundai",
    model,
    year: 2020,
    highlights: [],
    features: [],
    imperfections: [],
    trustSignals: []
  };
}

function image(id: string, index: number): NormalizedImage {
  return {
    id,
    url: `data:image/png;base64,${Buffer.from(id).toString("base64")}`,
    source: "upload",
    index,
    roleHint: id,
    status: "validated"
  };
}

function render(requestId: string): RenderResult {
  const plan = planFor(requestId);
  return {
    url: `http://localhost:4311/media/${requestId}/final.mp4`,
    localPath: `outputs/${requestId}/final.mp4`,
    durationSec: 10,
    plan
  };
}

function planFor(requestId: string): ReelPlan {
  return {
    requestId,
    car: car("DEMO123", "Creta"),
    reelMode: "product_reel",
    language: "en",
    targetDurationSec: 10,
    actualPlannedDurationSec: 10,
    selectedVoice: { provider: "mock", rationale: "test", language: "en" },
    sellingPoints: [],
    rejectedImages: [],
    scenes: [
      {
        sceneId: "scene-1",
        order: 0,
        type: "hook",
        imageId: "front",
        imageUrl: "mock",
        imageRole: "front",
        startSec: 0,
        endSec: 10,
        durationSec: 10,
        voiceoverText: "Test line",
        subtitleText: "Test line",
        overlayText: "Test line",
        safeTextRegion: { x: 0, y: 0.75, w: 1, h: 0.2, reason: "bottom" },
        motion: { type: "push_in", intensity: "subtle" },
        transition: "cut",
        assetStrategy: "original"
      }
    ],
    fullVoiceoverText: "Test line",
    subtitles: [{ index: 1, startSec: 0, endSec: 10, text: "Test line" }],
    renderDirectives: {
      aspectRatio: "9:16",
      width: 1080,
      height: 1920,
      fps: 30,
      avoidCropSubject: true,
      backgroundStrategy: "blurred_fill"
    },
    warnings: []
  };
}
