# Script tự động cài đặt Ollama trên Windows (hỗ trợ tải nối tiếp qua curl -C -) và kéo mô hình qwen2.5:3b
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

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
  Write-Host "[1/3] Đang tải OllamaSetup.exe (hỗ trợ tải nối tiếp nếu ngắt mạng)..."
  & curl.exe -L -C - --retry 5 -o "$setupPath" "$setupUrl"
  if ($LASTEXITCODE -ne 0) {
    throw "Tải OllamaSetup.exe thất bại (mã lỗi $LASTEXITCODE)."
  }

  Write-Host "[2/3] Đang cài đặt Ollama im lặng..."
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

Write-Host "[3/3] Đang tải mô hình qwen2.5:3b..."
& $ollamaExe pull qwen2.5:3b
if ($LASTEXITCODE -ne 0) {
  throw "Tải mô hình qwen2.5:3b thất bại (mã lỗi $LASTEXITCODE)."
}

Write-Host "Hoàn tất cài đặt Ollama và mô hình qwen2.5:3b! Kiểm tra danh sách mô hình:"
& $ollamaExe list
