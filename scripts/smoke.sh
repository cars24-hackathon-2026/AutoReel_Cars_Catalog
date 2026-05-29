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

for attempt in $(seq 1 60); do
  if curl -fsS http://localhost:4311/health >/tmp/cars24-health.json; then
    break
  fi
  sleep 1
  if [ "$attempt" = "60" ]; then
    echo "API health endpoint did not become ready."
    exit 1
  fi
done

echo "Health:"
curl -fsS http://localhost:4311/health
echo

echo "Upserting demo car..."
node <<'NODE' >/tmp/cars24-upsert.json
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000">
  <rect width="100%" height="100%" fill="#e8eef7"/>
  <path d="M260 650c45-145 180-250 380-295h370c170 50 285 150 340 295z" fill="#ffffff" stroke="#334155" stroke-width="18"/>
  <circle cx="535" cy="700" r="92" fill="#111827"/><circle cx="1080" cy="700" r="92" fill="#111827"/>
  <text x="800" y="250" text-anchor="middle" font-family="Arial" font-size="64" font-weight="900" fill="#172033">DEMO123</text>
</svg>`;
process.stdout.write(JSON.stringify({
  metadata: {
    make: "Hyundai",
    model: "Creta",
    variant: "SX Automatic",
    year: 2020,
    price: "Rs 9.8 lakh",
    city: "Delhi",
    fuel: "Petrol",
    transmission: "Automatic",
    odometerKm: 42000,
    ownerCount: 1,
    highlights: ["Admin-updated demo inventory", "Automatic compact SUV", "Buyer-ready photo set"],
    features: ["Touchscreen", "Rear camera"],
    imperfections: ["Minor bumper scratch"]
  },
  uploadedImages: [{
    name: "demo-front.svg",
    mimeType: "image/svg+xml",
    dataUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`
  }]
}));
NODE

curl -fsS \
  -X PUT \
  -H "content-type: application/json" \
  -d @/tmp/cars24-upsert.json \
  http://localhost:4311/api/cars/DEMO123 >/tmp/cars24-resolve.json

curl -fsS http://localhost:4311/api/cars/DEMO123 >/tmp/cars24-get-car.json

echo "Generating 10s async demo reel..."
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

node <<'NODE' >/tmp/cars24-job-final.json
const fs = require("fs");
(async () => {
  const response = JSON.parse(fs.readFileSync("/tmp/cars24-generate.json", "utf8"));
  let job;
  for (let attempt = 0; attempt < 180; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, attempt < 2 ? 600 : 1500));
    const res = await fetch(`http://localhost:4311/api/jobs/${response.jobId}`);
    if (!res.ok) throw new Error(`Job poll failed with HTTP ${res.status}`);
    job = await res.json();
    if (job.status === "done" || job.status === "failed") break;
  }
  if (!job || job.status !== "done") {
    console.error(JSON.stringify(job ?? response, null, 2));
    process.exit(1);
  }
  process.stdout.write(JSON.stringify(job));
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
NODE

curl -fsS http://localhost:4311/api/cars/DEMO123/generated-content >/tmp/cars24-generated-content.json

node <<'NODE'
const fs = require("fs");
const job = JSON.parse(fs.readFileSync("/tmp/cars24-job-final.json", "utf8"));
const content = JSON.parse(fs.readFileSync("/tmp/cars24-generated-content.json", "utf8"));
const first = job.videos?.[0];
console.log("Status:", job.status);
console.log("Job ID:", job.jobId);
console.log("Video URL:", first?.url);
console.log("Local path:", first?.localPath);
console.log("Consumer items:", content.items?.length || 0);
console.log("Warnings:", (job.warnings || []).map(w => w.code).join(", ") || "none");
NODE
