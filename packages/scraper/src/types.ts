import type { NormalizedCar, NormalizedImage } from "@cars24/shared";

export type ScrapeWarning = {
  code: string;
  message: string;
  recoverable: boolean;
};

export type ImageCandidate = {
  url: string;
  source: "html" | "srcset" | "json" | "css" | "network";
  width?: number;
  height?: number;
  roleHint?: string;
};

export type ScrapeResult = {
  car?: NormalizedCar;
  images: NormalizedImage[];
  rejectedImages: NormalizedImage[];
  catalogHighlights: string[];
  warnings: ScrapeWarning[];
  raw?: unknown;
};
