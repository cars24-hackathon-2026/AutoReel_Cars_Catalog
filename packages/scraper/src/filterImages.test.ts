import { describe, expect, it } from "vitest";
import { filterRelevantImagesWithHeuristics } from "./filterImages.js";

describe("image candidate filtering", () => {
  it("rejects obvious logos and landscapes", () => {
    const result = filterRelevantImagesWithHeuristics([
      { url: "https://img.cars24.com/photo/car-front.jpg", source: "html" },
      { url: "https://img.cars24.com/logo.png", source: "html" },
      { url: "https://img.cars24.com/waterfall.jpg", source: "html" }
    ]);
    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toHaveLength(2);
  });

  it("does not reject Cars24 upload URLs because uploads contains ads", () => {
    const result = filterRelevantImagesWithHeuristics([
      {
        url: "https://media.cars24.com/hello-ar/dev/transformed/uploads/abc/slot/1.jpg?w=700&h=403&format=auto",
        source: "html",
        roleHint: "2018 Hyundai Creta Front"
      }
    ]);
    expect(result.accepted).toHaveLength(1);
  });
});
