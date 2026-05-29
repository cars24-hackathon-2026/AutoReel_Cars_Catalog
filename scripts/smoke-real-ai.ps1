$ErrorActionPreference = "Stop"

$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $Root

if (!(Test-Path ".env.docker")) {
  throw ".env.docker is required. Copy .env.docker.example to .env.docker and add real keys."
}

$envText = Get-Content ".env.docker" -Raw
if ($envText -notmatch "(?m)^OPENAI_API_KEY=(?!replace_me).+") {
  throw "OPENAI_API_KEY is missing or still replace_me."
}
if ($envText -notmatch "(?m)^ELEVENLABS_API_KEY=(?!replace_me).+") {
  throw "ELEVENLABS_API_KEY is missing or still replace_me."
}

docker compose up --build -d | Out-Host

$resolved = Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:4311/api/resolve-input" `
  -ContentType "application/json" `
  -Body (@{ type = "carId"; carId = "11403695190" } | ConvertTo-Json -Compress)

$payload = @{
  inputSource = $resolved.car.source
  car = $resolved.car
  images = $resolved.images
  options = @{
    reelCount = 1
    durationSec = 10
    language = "auto"
    reelMode = "premium_showroom"
    naturalLanguageIntent = "Make a premium 10s English product reel"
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
for ($i = 0; $i -lt 240; $i++) {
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

$first = $job.videos[0]
Write-Host "Status: $($job.status)"
Write-Host "Selected voice: $($first.plan.selectedVoice.label)"
Write-Host "Warnings: $(([string[]]($job.warnings | ForEach-Object { \"$($_.code): $($_.message)\" })) -join ' | ')"
Write-Host "Video URL: $($first.url)"
Write-Host "Local path: $($first.localPath)"
