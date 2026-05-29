#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -f ".env.docker" ]; then
  cp .env.docker.example .env.docker
  echo "Created .env.docker from example placeholders."
fi

echo "Building TypeScript and Next.js..."
corepack pnpm build >/tmp/cars24-build.log

if ! curl -fsS http://localhost:4311/health >/tmp/cars24-health.json; then
  echo "API is not running; starting Docker compose..."
  docker compose up --build -d
fi

echo "Health:"
curl -fsS http://localhost:4311/health
echo

echo "Resolving mock car..."
curl -fsS \
  -H "content-type: application/json" \
  -d '{"type":"carId","carId":"11403695190"}' \
  http://localhost:4311/api/resolve-input >/tmp/cars24-resolve.json

echo "Generating 10s mock/fallback reel..."
node <<'NODE' >/tmp/cars24-generate-payload.json
const fs = require("fs");
const resolved = JSON.parse(fs.readFileSync("/tmp/cars24-resolve.json", "utf8"));
process.stdout.write(JSON.stringify({
  inputSource: resolved.car.source,
  car: resolved.car,
  images: resolved.images,
  options: {
    reelCount: 1,
    durationSec: 10,
    language: "hinglish",
    reelMode: "influencer_walkthrough",
    naturalLanguageIntent: "Make it a 10s Hinglish influencer walkthrough",
    aspectRatio: "9:16",
    audioMode: "voiceover",
    imageAssetMode: "mixed_original_plus_ai_enhanced",
    voiceStrategy: "auto"
  }
}));
NODE

curl -fsS \
  -H "content-type: application/json" \
  -d @/tmp/cars24-generate-payload.json \
  http://localhost:4311/api/generate-reel >/tmp/cars24-generate.json

node <<'NODE'
const fs = require("fs");
const response = JSON.parse(fs.readFileSync("/tmp/cars24-generate.json", "utf8"));
const first = response.videos?.[0];
console.log("Status:", response.status);
console.log("Video URL:", first?.url);
console.log("Local path:", first?.localPath);
console.log("Warnings:", (response.warnings || []).map(w => w.code).join(", ") || "none");
NODE
