# Cars24 AI Reel Generator

Car Catalog Management 2.0 rebuild for the Token Hackathon. This is a Dockerized AI SaaS demo that resolves a mock ERP car ID, manual vehicle data, or a public Cars24 listing URL, then plans and renders short 9:16 MP4 reels with FFmpeg.

Local mock/fallback mode works without paid APIs. Real AI mode uses OpenAI for curation and ElevenLabs for voiceover when valid keys are present in `.env.docker`.

## Ports

- Web: `http://localhost:4310`
- API health: `http://localhost:4311/health`

## Screenshots

![Screenshot](./scr.png)

## Setup

```bash
cp .env.docker.example .env.docker
corepack pnpm install
corepack pnpm build
corepack pnpm test
docker compose up --build
```

Never commit `.env.docker`. It is gitignored.

## Mock Mode

You can run the demo with placeholder env values. If OpenAI or ElevenLabs keys are missing, the API falls back to deterministic mock planning and silent placeholder audio, then still renders an MP4 through FFmpeg in Docker.

Try in the UI:

```text
Make a 15s Hinglish influencer-style reel for @11403695190
```

## Real AI Mode

Edit `.env.docker` locally and set:

```env
LOCAL_MOCK_AI=false
ENABLE_AI_IMAGE_ASSETS=true
OPENAI_API_KEY=...
OPENAI_CURATION_MODEL=gpt-4o-2024-08-06
OPENAI_IMAGE_MODEL=gpt-image-2
ELEVENLABS_API_KEY=...
ELEVENLABS_MODEL_ID=eleven_multilingual_v2
ELEVENLABS_VOICE_ID=...
ELEVENLABS_VOICE_LIBRARY_JSON=[{"id":"...","label":"Hindi Male Energetic","languageHints":["hi-IN","hinglish"],"tone":["energetic","sales","walkthrough"]}]
FFMPEG_PATH=ffmpeg
FFPROBE_PATH=ffprobe
WEB_PORT=4310
API_PORT=4311
```

The voice library is preferred. `ELEVENLABS_VOICE_ID` is only the legacy fallback.

## Input Modes

Mock ERP:

- Enter `@11403695190`.
- Unknown IDs return “Car ID not found” and the UI clears stale car data.

Manual upload:

- Add up to 50 images.
- Fill make/model/year/price/specs/highlights.
- Review the confirmation modal.
- Confirm to populate the vehicle panel and enable generation.

Cars24 URL:

- Paste a no-login public Cars24 CDP URL.
- The API validates SSRF safety, extracts metadata/highlights, filters images, and rejects broken or irrelevant assets.

## Generated Outputs

Rendered media is saved under:

```text
outputs/<requestId>/
├── plan.json
├── voiceover.mp3
├── subtitles.srt
├── subtitles.ass
├── render.log
├── scenes/
├── clips/
└── final.mp4
```

The API serves videos at:

```text
http://localhost:4311/media/<requestId>/final.mp4
```

Generation is asynchronous. `POST /api/generate-reel` returns a `jobId` immediately, and the UI polls:

```text
http://localhost:4311/api/jobs/<jobId>
```

## Saved Car + Consumer APIs

For the demo, admin-updated car metadata, photos, jobs, and generated content are persisted in SQLite at:

```text
outputs/demo-content.sqlite
```

Useful endpoints:

```text
PUT  /api/cars/<carId>
GET  /api/cars/<carId>
GET  /api/cars/<carId>/generated-content
GET  /api/cars/<carId>/generated-content?includePlan=true
```

`GET /api/cars/<carId>/generated-content` returns playable MP4 URLs for consumer surfaces such as CDPs, WhatsApp bots, or landing pages.

## Smoke Tests

```bash
bash scripts/smoke.sh
bash scripts/smoke-real-ai.sh
```

`smoke-real-ai.sh` requires real OpenAI and ElevenLabs keys in `.env.docker`.

On Windows without Bash/WSL, use:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/smoke.ps1
powershell -ExecutionPolicy Bypass -File scripts/smoke-real-ai.ps1
```

## Troubleshooting

- Missing OpenAI key: mock curation is used and a warning is shown.
- Missing ElevenLabs key or voice ID: mock placeholder audio is used and rendering continues.
- FFmpeg missing locally: local render commands fail; Docker API image installs FFmpeg/FFprobe.
- Playwright browser issue: static Cars24 extraction still runs; URL mode returns a controlled warning if dynamic scrape fails.
- Audio too long: the API compresses script once and regenerates voice when using ElevenLabs; final render is never hard-cut mid-sentence.
- No usable images: the resolver returns a clear error and generation stays disabled.
- Invalid URL: localhost/private/non-Cars24 URLs are rejected by the SSRF guard.

## Security

- Do not use AWS Bedrock.
- Do not commit `.env`, `.env.*`, keys, rendered media, or logs.
- If any secret ever appears in tracked files, remove it and rotate it.
- If optional AWS infrastructure is added later, every resource must be tagged `Owner=aman.mittal984@gmail.com`.

## Developer Checklist

- Node.js LTS
- pnpm via Corepack
- Docker Desktop
- Git
- Browser for UI testing
- Optional local FFmpeg; required inside Docker and already installed there
- OpenAI API key for real AI mode
- ElevenLabs API key and voice IDs for real voice mode
- AWS credentials only if optional infra is added later
