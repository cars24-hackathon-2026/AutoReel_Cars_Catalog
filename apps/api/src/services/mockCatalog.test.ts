import { describe, expect, it } from "vitest";
import { loadConfig } from "../config.js";
import { loadMockCar } from "./mockCatalog.js";

describe("mock catalog", () => {
  it("loads the known mock car", async () => {
    const config = loadConfig();
    const result = await loadMockCar({
      repoRoot: config.repoRoot,
      publicBaseUrl: "http://localhost:4311",
      carId: "@11403695190"
    });
    expect(result?.car.model).toBe("Creta");
    expect(result?.images.length).toBeGreaterThan(0);
    expect(result?.rejectedImages.length).toBeGreaterThan(0);
  });

  it("returns undefined for unknown cars", async () => {
    const config = loadConfig();
    const result = await loadMockCar({
      repoRoot: config.repoRoot,
      publicBaseUrl: "http://localhost:4311",
      carId: "@9999999999"
    });
    expect(result).toBeUndefined();
  });
});
