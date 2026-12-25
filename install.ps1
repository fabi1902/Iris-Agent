# Installs what Iris Agent needs into %USERPROFILE%\.iris (about 2 GB): Electron and libraries via npm,
# the hand model from Google and the speech model from Hugging Face. Every model file is checked by SHA-256.
# Safe to run again: whatever is already there and intact is kept.
param([string]$Target = (Join-Path $env:USERPROFILE '.iris'))
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
function Stop-Install($Text) { Write-Host "`n$Text" -ForegroundColor Red; exit 1 }

if (-not [Environment]::Is64BitOperatingSystem) { Stop-Install 'Iris Agent needs 64-bit Windows.' }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { Stop-Install 'Node.js is missing. Install the LTS version from https://nodejs.org and run this again.' }
$major = [int]((& node.exe --version).TrimStart('v').Split('.')[0])
if ($major -lt 22) { Stop-Install "Node.js $major is too old. Iris Agent needs version 22 or newer: https://nodejs.org" }

$run = Join-Path $Target 'laufzeit'; $models = Join-Path $run 'modelle'
New-Item -ItemType Directory -Force $models | Out-Null

Write-Host '1/2  Libraries (Electron, MediaPipe, Transformers.js) ...'
Copy-Item (Join-Path $PSScriptRoot 'app\laufzeit\package.json'), (Join-Path $PSScriptRoot 'app\laufzeit\package-lock.json') $run -Force
Push-Location $run
try { & npm.cmd ci --no-audit --no-fund --loglevel=error; $code = $LASTEXITCODE } finally { Pop-Location }
if ($code -ne 0) { Stop-Install 'npm could not install the libraries. If Iris is running, quit it first and try again.' }
$electron = Join-Path $run 'node_modules\electron'
if (-not (Test-Path (Join-Path $electron 'dist\electron.exe'))) { & node.exe (Join-Path $electron 'install.js') }
if (-not (Test-Path (Join-Path $electron 'dist\electron.exe'))) { Stop-Install 'Electron could not be downloaded.' }

Write-Host '2/2  Models (about 770 MB) ...'
$whisper = 'onnx-community/whisper-large-v3-turbo'
$hf = "https://huggingface.co/$whisper/resolve/360ebcde2559d60bb474678be3c1de9ef347d01a"
$files = @(
  @('hand_landmarker.task', 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'),
  @("$whisper/config.json", "$hf/config.json", '35cd83669f75bc2867f3b3a4461850392d5e308cd6ea951c3700539883c28df1'),
  @("$whisper/generation_config.json", "$hf/generation_config.json", '16f95291d2f47c944d3c2b19390bba7965666555c1ea2a0bdc850d1fab45612f'),
  @("$whisper/preprocessor_config.json", "$hf/preprocessor_config.json", '7ccc62c6f2765af1f3b46c00c9b5894426835a05021c8b9c01eecb6dfb542711'),
  @("$whisper/tokenizer.json", "$hf/tokenizer.json", '6d8cbd7cd0d8d5815e478dac67b85a26bbe77c1f5e0c6d76d1ce2abc0e5f21ca'),
  @("$whisper/tokenizer_config.json", "$hf/tokenizer_config.json", '844b642c73a91359722f47b35705f7174686df33d252695d8572cf9ac03a6389'),
  @("$whisper/onnx/encoder_model_q4.onnx", "$hf/onnx/encoder_model_q4.onnx", '7e64b20dd7b556cb7a2c1c65d9fbf31af985323c006f993d2a9dd10083547d78'),
  @("$whisper/onnx/decoder_model_merged_q4.onnx", "$hf/onnx/decoder_model_merged_q4.onnx", '8b933ac24074a24a1635084d06a4ed37e387ef22d980f184a5fc27418e9ceeb8')
)
foreach ($f in $files) {
  $path = Join-Path $models $f[0]; $name = Split-Path $path -Leaf
  if ((Test-Path $path) -and (Get-FileHash $path -Algorithm SHA256).Hash -eq $f[2]) { Write-Host "     $name (already there)"; continue }
  Write-Host "     $name"
  New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
  $part = "$path.part"
  try { Invoke-WebRequest $f[1] -OutFile $part -UseBasicParsing } catch { Stop-Install "Download failed: $name. $($_.Exception.Message)" }
  if ((Get-FileHash $part -Algorithm SHA256).Hash -ne $f[2]) { Remove-Item $part -Force; Stop-Install "$name arrived damaged. Please run this again." }
  Move-Item $part $path -Force
}
Write-Host "`nDone. Start Iris with a double-click on 'Iris starten.vbs'." -ForegroundColor Green
