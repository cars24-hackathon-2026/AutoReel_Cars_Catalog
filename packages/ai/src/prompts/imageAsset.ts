export const IMAGE_ASSET_PROMPT_TEMPLATE = `Create a premium vertical 9:16 editorial scene card using the provided original car photo as the immutable source.

Preserve the exact car color, body shape, make/model appearance, wheels, visible condition, proportions, and all visible car details.

Do not alter the car itself.
Do not change the color.
Do not change the vehicle identity.
Do not add unverified features.
Do not add badges, sunroof, alloy wheels, lights, scratches, dents, people, roads, or objects that imply features not visible in the original.

Improve only:
- composition
- clean background
- editorial lighting mood
- depth
- typography-safe space
- premium visual polish

Do not render any readable text, letters, numbers, badges, labels, UI cards, price text, model text, callouts, icons, logos, or watermark-like marks in the image.
Leave the image clean. The application will add all typography and callout boxes after generation.

Keep the full car visible, sharp, and uncropped.
Leave a clean safe area for overlay text at: {{safeRegion}}.

Vehicle summary: {{vehicleSummary}}
Reel mode: {{reelMode}}
Overlay text theme for mood only, not for rendering as text: {{overlayText}}

If faithful preservation is not possible, produce a conservative version that keeps the original image composition and only adds a clean background/text-safe treatment.`;

export function buildImageAssetPrompt(input: {
  safeRegion: string;
  vehicleSummary: string;
  reelMode: string;
  overlayText: string;
}) {
  return IMAGE_ASSET_PROMPT_TEMPLATE.replace("{{safeRegion}}", input.safeRegion)
    .replace("{{vehicleSummary}}", input.vehicleSummary)
    .replace("{{reelMode}}", input.reelMode)
    .replace("{{overlayText}}", input.overlayText);
}
