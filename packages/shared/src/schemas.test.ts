import { describe, expect, it } from "vitest";
import { GenerateOptionsSchema, ResolveInputRequestSchema } from "./schemas.js";

describe("shared schemas", () => {
  it("accepts valid reel duration and count", () => {
    const parsed = GenerateOptionsSchema.parse({
      reelCount: 4,
      durationSec: 30,
      language: "hinglish",
      reelMode: "premium_showroom"
    });
    expect(parsed.reelCount).toBe(4);
    expect(parsed.durationSec).toBe(30);
  });

  it("rejects invalid reel duration", () => {
    expect(() =>
      GenerateOptionsSchema.parse({
        reelCount: 1,
        durationSec: 12
      })
    ).toThrow();
  });

  it("rejects invalid reel count", () => {
    expect(() =>
      GenerateOptionsSchema.parse({
        reelCount: 5,
        durationSec: 15
      })
    ).toThrow();
  });

  it("accepts car id with optional @", () => {
    expect(ResolveInputRequestSchema.parse({ type: "carId", carId: "@11403695190" }).carId).toBe(
      "@11403695190"
    );
    expect(ResolveInputRequestSchema.parse({ type: "carId", carId: "DEMO123" }).carId).toBe("DEMO123");
  });
});
