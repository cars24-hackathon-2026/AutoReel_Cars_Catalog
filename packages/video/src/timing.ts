import type { ReelPlan } from "@cars24/shared";

export function estimateSpeechSeconds(text: string, language: ReelPlan["language"]): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const wordsPerSecond = language === "hi" || language === "hinglish" ? 2.25 : 2.65;
  return Math.max(1.1, words / wordsPerSecond);
}

export function getWordBudget(durationSec: number, language: ReelPlan["language"]): { min: number; max: number } {
  const english: Record<number, [number, number]> = {
    10: [20, 26],
    15: [35, 42],
    20: [48, 58],
    25: [62, 72],
    30: [75, 88]
  };
  const [min, max] = english[durationSec] ?? [35, 42];
  const factor = language === "hi" || language === "hinglish" ? 0.88 : 1;
  return { min: Math.round(min * factor), max: Math.round(max * factor) };
}

export function normalizeSceneTimings(plan: ReelPlan, finalDurationSec: number): ReelPlan {
  const count = plan.scenes.length;
  const usable = Math.max(finalDurationSec, 1);
  const speechWeights = plan.scenes.map((scene, index) => {
    const speech = estimateSpeechSeconds(scene.voiceoverText, plan.language);
    const visualHold = index === count - 1 ? 0.55 : 0.22;
    return Math.max(1.15, speech + visualHold);
  });
  const total = speechWeights.reduce((sum, duration) => sum + duration, 0);
  let cursor = 0;
  const scenes = plan.scenes.map((scene, index) => {
    const weighted = speechWeights[index]! * (usable / total);
    const duration = index === count - 1 ? Math.max(1.15, usable - cursor) : Math.max(1.15, weighted);
    const startSec = round(cursor);
    cursor += duration;
    return {
      ...scene,
      startSec,
      endSec: round(Math.min(cursor, usable)),
      durationSec: round(Math.min(duration, usable - startSec))
    };
  });
  const subtitles = scenes.map((scene, index) => ({
    index: index + 1,
    startSec: scene.startSec,
    endSec: scene.endSec,
    text: scene.subtitleText
  }));
  return {
    ...plan,
    actualPlannedDurationSec: round(usable),
    scenes,
    subtitles
  };
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
