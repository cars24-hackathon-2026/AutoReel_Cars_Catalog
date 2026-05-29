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
  const durations =
    total <= usable
      ? speechWeights.map((duration, index) => (index === count - 1 ? duration + (usable - total) : duration))
      : speechWeights.map((duration) => duration * (usable / total));
  let cursor = 0;
  const scenes = plan.scenes.map((scene, index) => {
    const duration = index === count - 1 ? Math.max(1.15, usable - cursor) : Math.max(1.15, durations[index]!);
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

export function retimePlanToSceneAudioDurations(
  plan: ReelPlan,
  sceneAudioDurations: number[],
  finalDurationSec: number
): ReelPlan {
  const usable = Math.max(finalDurationSec, sceneAudioDurations.reduce((sum, value) => sum + value, 0), 1);
  let cursor = 0;
  const scenes = plan.scenes.map((scene, index) => {
    const audioDuration = Math.max(0.35, sceneAudioDurations[index] ?? estimateSpeechSeconds(scene.voiceoverText, plan.language));
    const isLast = index === plan.scenes.length - 1;
    const durationSec = isLast ? Math.max(audioDuration, usable - cursor) : audioDuration;
    const startSec = round(cursor);
    cursor += durationSec;
    return {
      ...scene,
      startSec,
      endSec: round(cursor),
      durationSec: round(durationSec),
      subtitleText: scene.subtitleText
    };
  });
  const subtitles = scenes.map((scene, index) => {
    const audioDuration = Math.max(0.35, sceneAudioDurations[index] ?? scene.durationSec);
    return {
      index: index + 1,
      startSec: scene.startSec,
      endSec: round(Math.min(scene.endSec, scene.startSec + audioDuration)),
      text: scene.subtitleText
    };
  });
  return {
    ...plan,
    actualPlannedDurationSec: round(scenes.at(-1)?.endSec ?? usable),
    scenes,
    subtitles
  };
}

export function extendFinalSceneToDuration(plan: ReelPlan, finalDurationSec: number): ReelPlan {
  const current = plan.scenes.at(-1)?.endSec ?? 0;
  if (Math.abs(current - finalDurationSec) < 0.03) return plan;
  let scenes = plan.scenes;
  if (current < finalDurationSec && scenes.length) {
    scenes = scenes.map((scene, index) =>
      index === scenes.length - 1
        ? { ...scene, endSec: round(finalDurationSec), durationSec: round(finalDurationSec - scene.startSec) }
        : scene
    );
  }
  return {
    ...plan,
    actualPlannedDurationSec: round(finalDurationSec),
    scenes
  };
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
