export const IMAGE_QA_PROMPT = `You are checking an AI-generated car scene card against the original reference image.

Return strict JSON with:
{
  "approved": boolean,
  "reasons": string[],
  "colorSame": boolean,
  "bodyTypeSame": boolean,
  "carUncropped": boolean,
  "noHallucinatedFeatures": boolean,
  "sharpEnough": boolean,
  "safeTextSpace": boolean
}

Approve clean studio/editorial background changes, reflections, lighting mood, typography-safe space, and composition improvements when the car itself remains faithful.

Reject only if the car color, make/model appearance, body type, wheels, visible condition, or verified features changed. Reject if the car is cropped badly or if new unverified features were added.`;
