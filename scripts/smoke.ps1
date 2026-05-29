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

$healthy = $false
for ($i = 0; $i -lt 60; $i++) {
  try {
    Invoke-RestMethod -Uri "http://localhost:4311/health" -Method Get | Out-Null
    $healthy = $true
    break
  } catch {
    Start-Sleep -Seconds 1
  }
}
if (!$healthy) {
  throw "API health endpoint did not become ready."
}

Write-Host "Health:"
Invoke-RestMethod -Uri "http://localhost:4311/health" -Method Get | ConvertTo-Json -Compress | Write-Host

Write-Host "Upserting demo car..."
$svg = @"
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000">
  <rect width="100%" height="100%" fill="#e8eef7"/>
  <path d="M260 650c45-145 180-250 380-295h370c170 50 285 150 340 295z" fill="#ffffff" stroke="#334155" stroke-width="18"/>
  <circle cx="535" cy="700" r="92" fill="#111827"/><circle cx="1080" cy="700" r="92" fill="#111827"/>
  <text x="800" y="250" text-anchor="middle" font-family="Arial" font-size="64" font-weight="900" fill="#172033">DEMO123</text>
</svg>
"@
$dataUrl = "data:image/svg+xml;base64," + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($svg))
$upsertPayload = @{
  metadata = @{
    make = "Hyundai"
    model = "Creta"
    variant = "SX Automatic"
    year = 2020
    price = "Rs 9.8 lakh"
    city = "Delhi"
    fuel = "Petrol"
    transmission = "Automatic"
    odometerKm = 42000
    ownerCount = 1
    highlights = @("Admin-updated demo inventory", "Automatic compact SUV", "Buyer-ready photo set")
    features = @("Touchscreen", "Rear camera")
    imperfections = @("Minor bumper scratch")
  }
  uploadedImages = @(
    @{
      name = "demo-front.svg"
      mimeType = "image/svg+xml"
      dataUrl = $dataUrl
    }
  )
} | ConvertTo-Json -Depth 20 -Compress

$resolved = Invoke-RestMethod `
  -Method Put `
  -Uri "http://localhost:4311/api/cars/DEMO123" `
  -ContentType "application/json" `
  -Body $upsertPayload

Invoke-RestMethod -Uri "http://localhost:4311/api/cars/DEMO123" -Method Get | Out-Null

Write-Host "Generating 10s async demo reel..."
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

$job = $null
for ($i = 0; $i -lt 180; $i++) {
  Start-Sleep -Milliseconds $(if ($i -lt 2) { 600 } else { 1500 })
  $job = Invoke-RestMethod -Uri "http://localhost:4311/api/jobs/$($response.jobId)" -Method Get
  if ($job.status -eq "done" -or $job.status -eq "failed") {
    break
  }
}
if (!$job -or $job.status -ne "done") {
  $job | ConvertTo-Json -Depth 20 | Write-Host
  throw "Generation did not finish successfully."
}

$content = Invoke-RestMethod -Uri "http://localhost:4311/api/cars/DEMO123/generated-content" -Method Get
$first = $job.videos[0]
Write-Host "Status: $($job.status)"
Write-Host "Job ID: $($job.jobId)"
Write-Host "Video URL: $($first.url)"
Write-Host "Local path: $($first.localPath)"
Write-Host "Consumer items: $($content.items.Count)"
Write-Host "Warnings: $(([string[]]($job.warnings | ForEach-Object { $_.code })) -join ', ')"
