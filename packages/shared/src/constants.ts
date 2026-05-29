export const VERSION = "0.1.0";

export const REEL_DURATIONS = [10, 15, 20, 25, 30] as const;
export const REEL_COUNTS = [1, 2, 3, 4] as const;

export const REEL_MODES = [
  "product_reel",
  "car_story",
  "influencer_walkthrough",
  "lifestyle_composite",
  "premium_showroom",
  "budget_value_buyer",
  "family_practicality"
] as const;

export const LANGUAGES = ["auto", "en", "hi", "hinglish"] as const;

export const PROGRESS_STEPS = [
  "Resolve input",
  "Validate images",
  "AI curation",
  "Script + timing",
  "Voice generation",
  "Image assets",
  "FFmpeg render",
  "Ready"
] as const;

export const DEFAULT_REEL_COUNT = 1;
export const DEFAULT_REEL_DURATION_SECONDS = 15;
export const MAX_IMAGES = 50;
