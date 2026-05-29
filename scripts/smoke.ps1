$ErrorActionPreference = "Stop"

$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $Root

if (!(Test-Path ".env.docker")) {
  Copy-Item ".env.docker.example" ".env.docker"
  Write-Host "Created .env.docker from example placeholders."
}

Write-Host "Building TypeScript and Next.js..."
corepack pnpm build | Out-Host

try {
  Invoke-RestMethod -Uri "http://localhost:4311/health" -Method Get | Out-Null
} catch {
  Write-Host "API is not running; starting Docker compose..."
  docker compose up --build -d | Out-Host
}

Write-Host "Health:"
Invoke-RestMethod -Uri "http://localhost:4311/health" -Method Get | ConvertTo-Json -Compress | Write-Host

Write-Host "Resolving mock car..."
$resolved = Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:4311/api/resolve-input" `
  -ContentType "application/json" `
  -Body (@{ type = "carId"; carId = "11403695190" } | ConvertTo-Json -Compress)

Write-Host "Generating 10s mock/fallback reel..."
$payload = @{
  inputSource = $resolved.car.source
  car = $resolved.car
  images = $resolved.images
  options = @{
    reelCount = 1
    durationSec = 10
    language = "hinglish"
    reelMode = "influencer_walkthrough"
    naturalLanguageIntent = "Make it a 10s Hinglish influencer walkthrough"
    aspectRatio = "9:16"
    audioMode = "voiceover"
    imageAssetMode = "mixed_original_plus_ai_enhanced"
    voiceStrategy = "auto"
  }
} | ConvertTo-Json -Depth 20 -Compress

$response = Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:4311/api/generate-reel" `
  -ContentType "application/json" `
  -Body $payload

$first = $response.videos[0]
Write-Host "Status: $($response.status)"
Write-Host "Video URL: $($first.url)"
Write-Host "Local path: $($first.localPath)"
Write-Host "Warnings: $(([string[]]($response.warnings | ForEach-Object { $_.code })) -join ', ')"
