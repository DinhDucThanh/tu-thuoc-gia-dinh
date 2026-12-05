# Script tự động cài đặt Ollama trên Windows, kéo mô hình dự phòng qwen2.5:3b
# và đăng ký mô hình Dược sĩ fine-tune tu-thuoc-pharmacist nếu đã có file GGUF cục bộ.
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$rootDir = Split-Path -Parent $PSScriptRoot
$modelsDir = Join-Path $rootDir "ml_service\models"
$ggufPath = Join-Path $modelsDir "tu-thuoc-pharmacist-q8_0.gguf"
$modelfilePath = Join-Path $modelsDir "Modelfile.tu-thuoc-pharmacist"

$ollamaExe = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
$setupPath = Join-Path $env:TEMP "OllamaSetup.exe"
$setupUrl = "https://github.com/ollama/ollama/releases/latest/download/OllamaSetup.exe"

if (-not (Test-Path $ollamaExe)) {
  $cmd = Get-Command ollama -ErrorAction SilentlyContinue
  if ($cmd) {
    $ollamaExe = $cmd.Source
  }
}

if (-not (Test-Path $ollamaExe)) {
  Write-Host "[1/4] Đang tải OllamaSetup.exe (hỗ trợ tải nối tiếp nếu ngắt mạng)..."
  & curl.exe -L -C - --retry 5 -o "$setupPath" "$setupUrl"
  if ($LASTEXITCODE -ne 0) {
    throw "Tải OllamaSetup.exe thất bại (mã lỗi $LASTEXITCODE)."
  }

  Write-Host "[2/4] Đang cài đặt Ollama im lặng..."
  $proc = Start-Process -FilePath $setupPath -ArgumentList "/VERYSILENT /NORESTART" -Wait -PassThru
  if ($proc.ExitCode -ne 0) {
    throw "Cài đặt OllamaSetup.exe thất bại (mã lỗi $($proc.ExitCode))."
  }
}

if (-not (Test-Path $ollamaExe)) {
  $altExe = "C:\Program Files\Ollama\ollama.exe"
  if (Test-Path $altExe) { $ollamaExe = $altExe }
}
if (-not (Test-Path $ollamaExe)) {
  throw "Không tìm thấy ollama.exe sau khi cài đặt."
}

$ready = $false
try {
  $resp = Invoke-WebRequest -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 -UseBasicParsing
  if ($resp.StatusCode -eq 200) { $ready = $true }
} catch {
  $ready = $false
}

if (-not $ready) {
  Write-Host "Khởi chạy dịch vụ nền Ollama serve..."
  Start-Process -FilePath $ollamaExe -ArgumentList "serve" -WindowStyle Hidden
  for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 -UseBasicParsing
      if ($resp.StatusCode -eq 200) {
        $ready = $true
        break
      }
    } catch { }
  }
}

if (-not $ready) {
  throw "Dịch vụ Ollama chưa phản hồi trên http://127.0.0.1:11434/api/tags."
}

Write-Host "[3/4] Đang tải mô hình dự phòng qwen2.5:3b..."
& $ollamaExe pull qwen2.5:3b
if ($LASTEXITCODE -ne 0) {
  throw "Tải mô hình qwen2.5:3b thất bại (mã lỗi $LASTEXITCODE)."
}

if ((Test-Path $ggufPath) -and (Test-Path $modelfilePath)) {
  Write-Host "[4/4] Phát hiện GGUF cục bộ — đang đăng ký tu-thuoc-pharmacist từ Modelfile..."
  Push-Location -LiteralPath $modelsDir
  try {
    & $ollamaExe create tu-thuoc-pharmacist -f Modelfile.tu-thuoc-pharmacist
    if ($LASTEXITCODE -ne 0) {
      throw "Đăng ký mô hình tu-thuoc-pharmacist thất bại (mã lỗi $LASTEXITCODE)."
    }
  } finally {
    Pop-Location
  }
} else {
  Write-Host "[4/4] Chưa có tệp GGUF cục bộ tại ml_service\models\tu-thuoc-pharmacist-q8_0.gguf."
  Write-Host "      -> Chạy 'ml_service\.venv_llm\Scripts\python.exe ml_service\scripts\export_llm_to_ollama.py' để xuất, hoặc hệ thống sẽ dùng dự phòng qwen2.5:3b."
}

Write-Host "Hoàn tất cài đặt Ollama! Danh sách mô hình hiện có:"
& $ollamaExe list
