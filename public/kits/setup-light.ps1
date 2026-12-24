# Site Builder: light AI setup for old or small NVIDIA graphics cards (2 to 6 GB, such as a GTX 960M).
#
# Installs, in one folder (%USERPROFILE%\site-builder-ai):
#   - ComfyUI with the GGUF loaders, on the last PyTorch that still supports Maxwell cards (2.14, CUDA 12.6)
#   - Z-Image Turbo (Q4) for the stills and LTX-Video 2B distilled (Q8) for the clips, about 14 GB
#   - Ollama with a small model (qwen3:4b) for the words
# and writes start-comfyui.bat, which starts ComfyUI so the Site Builder site may send it work.
#
# Run it from PowerShell (Windows 10 or 11):
#   powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\setup-light.ps1"
# Running it again resumes where it stopped. Made by `npm run kits` from scripts/local/setup-light.ps1.

param(
  [string]$Root = "$env:USERPROFILE\site-builder-ai",
  [string]$Site = "https://site-builder-xi-green.vercel.app",
  [string]$WordsModel = "qwen3:4b"
)

# Native tools report failure by exit code (checked after each one); cmdlets stop on error themselves.
$ErrorActionPreference = "Continue"
$PSDefaultParameterValues["*:ErrorAction"] = "Stop"
$ProgressPreference = "SilentlyContinue"
$ComfySha = "dd235f0d0f3b43079258702d99e97f6ceba9f1d9"
$GgufSha = "6ea2651e7df66d7585f6ffee804b20e92fb38b8a"
$Models = @(
  @{ Dir = "diffusion_models"; Name = "z-image-turbo-Q4_K_M.gguf"; GB = 3.85; Url = "https://huggingface.co/unsloth/Z-Image-Turbo-GGUF/resolve/main/z-image-turbo-Q4_K_M.gguf" },
  @{ Dir = "text_encoders"; Name = "Qwen3-4B-Q4_K_M.gguf"; GB = 2.5; Url = "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf" },
  @{ Dir = "vae"; Name = "ae.safetensors"; GB = 0.34; Url = "https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors" },
  @{ Dir = "diffusion_models"; Name = "ltxv-2b-0.9.6-distilled-04-25-Q8_0.gguf"; GB = 2.09; Url = "https://huggingface.co/city96/LTX-Video-0.9.6-distilled-gguf/resolve/main/ltxv-2b-0.9.6-distilled-04-25-Q8_0.gguf" },
  @{ Dir = "vae"; Name = "LTX-Video-0.9.6-VAE-BF16.safetensors"; GB = 2.49; Url = "https://huggingface.co/city96/LTX-Video-0.9.6-distilled-gguf/resolve/main/LTX-Video-0.9.6-VAE-BF16.safetensors" },
  @{ Dir = "text_encoders"; Name = "t5-v1_1-xxl-encoder-Q4_K_M.gguf"; GB = 2.9; Url = "https://huggingface.co/city96/t5-v1_1-xxl-encoder-gguf/resolve/main/t5-v1_1-xxl-encoder-Q4_K_M.gguf" }
)

function Step($text) { Write-Host "`n== $text" -ForegroundColor Cyan }
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed (exit code $LASTEXITCODE). Run this script again to retry." } }
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User") }
function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function Has-Python312 { if (-not (Has "py")) { return $false }; & py -3.12 -c "print(1)" *> $null; return ($LASTEXITCODE -eq 0) }

Step "Your graphics card"
if (Has "nvidia-smi") { nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader }
else { Write-Host "nvidia-smi was not found. Install the latest NVIDIA driver for your card first (nvidia.com/drivers), then run this again." -ForegroundColor Yellow }

Step "Python 3.12 and Git"
if (-not (Has-Python312)) {
  winget install -e --id Python.Python.3.12 --scope user --accept-source-agreements --accept-package-agreements; Check "Installing Python"
  Refresh-Path
}
if (-not (Has "git")) {
  winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements; Check "Installing Git"
  Refresh-Path
}
New-Item -ItemType Directory -Force -Path $Root | Out-Null
Set-Location $Root

Step "ComfyUI (pinned to the version the builder was checked on)"
function Checkout($repo, $sha, $path) {
  if (Test-Path "$path\.git") { return }
  git init -q $path; Check "git init"
  git -C $path remote add origin $repo; Check "git remote"
  git -C $path fetch -q --depth 1 origin $sha; Check "Downloading $repo"
  git -C $path checkout -q FETCH_HEAD; Check "git checkout"
}
Checkout "https://github.com/comfyanonymous/ComfyUI" $ComfySha "$Root\ComfyUI"
Checkout "https://github.com/city96/ComfyUI-GGUF" $GgufSha "$Root\ComfyUI\custom_nodes\ComfyUI-GGUF"

Step "PyTorch 2.14 for CUDA 12.6 (the last build that runs on Maxwell cards like the GTX 960M)"
if (-not (Test-Path "$Root\venv\Scripts\python.exe")) { py -3.12 -m venv "$Root\venv"; Check "Making the Python environment" }
$Py = "$Root\venv\Scripts\python.exe"
& $Py -m pip install -q --upgrade pip; Check "pip"
& $Py -m pip install -q torch==2.14.0 torchvision==0.29.0 --index-url https://download.pytorch.org/whl/cu126; Check "Installing PyTorch"
"torch==2.14.0`ntorchvision==0.29.0" | Set-Content "$Root\constraints.txt"
& $Py -m pip install -q -r "$Root\ComfyUI\requirements.txt" "gguf>=0.13" -c "$Root\constraints.txt"; Check "Installing ComfyUI's parts"
& $Py -c "import torch; print('PyTorch', torch.__version__, '| card:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NOT FOUND (ComfyUI will use the processor, much slower)')"

Step "Model files (about 14 GB; they resume if the download stops)"
foreach ($m in $Models) {
  $dir = "$Root\ComfyUI\models\$($m.Dir)"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $file = "$dir\$($m.Name)"
  if ((Test-Path $file) -and ((Get-Item $file).Length -gt $m.GB * 0.9e9)) { Write-Host "  have $($m.Name)"; continue }
  Write-Host "  $($m.Name) ($($m.GB) GB)"
  curl.exe -L --retry 5 -C - -# -o "$file.part" $m.Url; Check "Downloading $($m.Name)"
  Move-Item -Force "$file.part" $file
}

Step "Start script"
@"
@echo off
rem Starts ComfyUI for Site Builder. --lowvram streams the models through a small card; --cpu-vae
rem decodes pictures on the processor so a 2 to 4 GB card never runs out of memory.
cd /d "$Root\ComfyUI"
"$Py" main.py --lowvram --cpu-vae --listen 127.0.0.1 --port 8188 --enable-cors-header $Site
pause
"@ | Set-Content -Encoding ASCII "$Root\start-comfyui.bat"
Write-Host "  $Root\start-comfyui.bat"

Step "Ollama and a small model for the words"
if (-not (Has "ollama")) {
  winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements; Check "Installing Ollama"
  Refresh-Path
}
setx OLLAMA_ORIGINS $Site | Out-Null
# Let go of the graphics card soon after writing, so ComfyUI has it for the pictures.
setx OLLAMA_KEEP_ALIVE 30s | Out-Null
if (Has "ollama") { ollama pull $WordsModel; Check "Downloading $WordsModel" }
else { Write-Host "  Open a new PowerShell window and run: ollama pull $WordsModel" -ForegroundColor Yellow }

Step "Done"
Write-Host @"
1. Quit Ollama from the tray (right-click its icon, Quit) and open it again, so it lets the site in.
2. Double-click $Root\start-comfyui.bat and wait for "To see the GUI go to".
3. Open $Site/local, set Picture size to Light, press Check now.
4. Write your prompt on the home page and press Build with my computer.
Expect a few minutes per still and per clip on a GTX 960M. Keep the window open while it works.
"@ -ForegroundColor Green
