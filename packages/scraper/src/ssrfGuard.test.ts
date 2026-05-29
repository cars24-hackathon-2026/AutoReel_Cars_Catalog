import { describe, expect, it } from "vitest";
import { assertSafePublicUrl, isPrivateIp } from "./ssrfGuard.js";

describe("ssrf guard", () => {
  it("allows public Cars24 URLs", () => {
    expect(() =>
      assertSafePublicUrl("https://www.cars24.com/buy-used-hyundai-creta-2018-cars-new-delhi-11403695190/")
    ).not.toThrow();
  });

  it("rejects localhost URLs", () => {
    expect(() => assertSafePublicUrl("http://localhost:4311/health")).toThrow();
  });

  it("rejects non-Cars24 by default", () => {
    expect(() => assertSafePublicUrl("https://example.com/car.jpg")).toThrow();
  });

  it("detects private IPv4 addresses", () => {
    expect(isPrivateIp("10.0.0.4")).toBe(true);
    expect(isPrivateIp("192.168.1.2")).toBe(true);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });
});
