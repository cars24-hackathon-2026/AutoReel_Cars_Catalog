#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -f ".env.docker" ]; then
  echo ".env.docker is required. Copy .env.docker.example to .env.docker and add real keys."
  exit 1
fi

if grep -Eq '^OPENAI_API_KEY=(replace_me)?$' .env.docker || ! grep -Eq '^OPENAI_API_KEY=.+' .env.docker; then
  echo "OPENAI_API_KEY is missing or still replace_me."
  exit 1
fi

if grep -Eq '^ELEVENLABS_API_KEY=(replace_me)?$' .env.docker || ! grep -Eq '^ELEVENLABS_API_KEY=.+' .env.docker; then
  echo "ELEVENLABS_API_KEY is missing or still replace_me."
  exit 1
fi

docker compose up --build -d

curl -fsS \
  -H "content-type: application/json" \
  -d '{"type":"carId","carId":"11403695190"}' \
  http://localhost:4311/api/resolve-input >/tmp/cars24-real-resolve.json

node <<'NODE' >/tmp/cars24-real-generate-payload.json
const fs = require("fs");
const resolved = JSON.parse(fs.readFileSync("/tmp/cars24-real-resolve.json", "utf8"));
process.stdout.write(JSON.stringify({
  inputSource: resolved.car.source,
  car: resolved.car,
  images: resolved.images,
  options: {
    reelCount: 1,
    durationSec: 10,
    language: "auto",
    reelMode: "premium_showroom",
    naturalLanguageIntent: "Make a premium 10s English product reel",
    aspectRatio: "9:16",
    audioMode: "voiceover",
    imageAssetMode: "mixed_original_plus_ai_enhanced",
    voiceStrategy: "auto"
  }
}));
NODE

curl -fsS \
  -H "content-type: application/json" \
  -d @/tmp/cars24-real-generate-payload.json \
  http://localhost:4311/api/generate-reel >/tmp/cars24-real-generate.json

node <<'NODE'
const fs = require("fs");
const response = JSON.parse(fs.readFileSync("/tmp/cars24-real-generate.json", "utf8"));
const first = response.videos?.[0];
console.log("Status:", response.status);
console.log("Selected voice:", first?.plan?.selectedVoice?.label || first?.plan?.selectedVoice?.provider);
console.log("Warnings:", (response.warnings || []).map(w => `${w.code}: ${w.message}`).join(" | ") || "none");
console.log("Video URL:", first?.url);
console.log("Local path:", first?.localPath);
NODE
