$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$MlDir = Join-Path $RootDir "ml_service"
$PythonExe = Join-Path $MlDir ".venv\Scripts\python.exe"
$MainPy = Join-Path $MlDir "main.py"
$PackageJson = Join-Path $RootDir "package.json"
$EnvLocalPath = Join-Path $RootDir ".env.local"

function Test-TcpPort {
  param([string]$HostName = "127.0.0.1", [int]$Port)
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $ar = $client.BeginConnect($HostName, $Port, $null, $null)
    $ok = $ar.AsyncWaitHandle.WaitOne(400, $false)
    if ($ok -and $client.Connected) {
      $client.EndConnect($ar)
      $client.Close()
      return $true
    }
    $client.Close()
    return $false
  } catch {
    return $false
  }
}

function Get-ConfiguredOllamaModel {
  param([string]$EnvPath, [string]$DefaultModel = "tu-thuoc-pharmacist")
  if (-not (Test-Path $EnvPath)) { return $DefaultModel }
  try {
    foreach ($line in Get-Content -LiteralPath $EnvPath -Encoding UTF8) {
      $trimmed = $line.Trim()
      if ($trimmed -match "^OLLAMA_MODEL\s*=\s*(.+)$") {
        $val = $Matches[1].Trim().Trim('"').Trim("'")
        if ($val) { return $val }
      }
    }
  } catch {}
  return $DefaultModel
}

if ($args -contains "--check") {
  Write-Host "[CHECK] RootDir: $RootDir"
  Write-Host "[CHECK] PythonExe exists: $(Test-Path $PythonExe) -> $PythonExe"
  Write-Host "[CHECK] MainPy exists: $(Test-Path $MainPy) -> $MainPy"
  Write-Host "[CHECK] PackageJson exists: $(Test-Path $PackageJson) -> $PackageJson"
  if (-not (Test-Path $PythonExe) -or -not (Test-Path $MainPy) -or -not (Test-Path $PackageJson)) {
    exit 1
  }
  Write-Host "[CHECK] ALL PATHS OK"
  exit 0
}

Write-Host "=== TU THUOC GIA DINH - 1-CLICK LAUNCHER ==="

if (-not (Test-Path $PythonExe)) {
  Write-Host "[ERROR] Missing Python venv at $PythonExe"
  exit 1
}

if (-not (Test-TcpPort -Port 8000)) {
  Write-Host "[1/4] Starting FastAPI AI/ML Server on http://127.0.0.1:8000 ..."
  $mlCmd = "Set-Location -LiteralPath '$($MlDir.Replace("'", "''"))'; & '.\.venv\Scripts\python.exe' -u -m uvicorn main:app --host 127.0.0.1 --port 8000"
  $mlEnc = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($mlCmd))
  Start-Process powershell.exe -ArgumentList "-NoExit", "-NoProfile", "-EncodedCommand", $mlEnc | Out-Null
} else {
  Write-Host "[1/4] FastAPI port 8000 is already running."
}

$TargetOllamaModel = Get-ConfiguredOllamaModel -EnvPath $EnvLocalPath -DefaultModel "tu-thuoc-pharmacist"
$OllamaExe = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
if (-not (Test-Path $OllamaExe)) {
  $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
  if ($ollamaCmd) { $OllamaExe = $ollamaCmd.Source }
}

$OllamaStartedOrUp = Test-TcpPort -Port 11434
if ((Test-Path $OllamaExe) -and -not $OllamaStartedOrUp) {
  try {
    Start-Process $OllamaExe -ArgumentList "serve" -WindowStyle Hidden | Out-Null
    $OllamaStartedOrUp = $true
    Write-Host "[2/4] Triggered local Ollama service ($TargetOllamaModel)."
  } catch {
    Write-Host "[2/4] Ollama skipped (using built-in Extractive Hybrid RAG)."
  }
} else {
  Write-Host "[2/4] Ollama optional check done ($TargetOllamaModel)."
}

if (-not (Test-TcpPort -Port 3000)) {
  Write-Host "[3/4] Starting Next.js Web Server on http://localhost:3000 ..."
  $webCmd = "Set-Location -LiteralPath '$($RootDir.Replace("'", "''"))'; npm run dev"
  $webEnc = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($webCmd))
  Start-Process powershell.exe -ArgumentList "-NoExit", "-NoProfile", "-EncodedCommand", $webEnc | Out-Null
} else {
  Write-Host "[3/4] Next.js port 3000 is already running."
}

Write-Host "[4/4] Waiting for FastAPI (8000) and Next.js (3000) to become ready..."
$mlReady = $false
$webReady = $false
for ($i = 0; $i -lt 45; $i++) {
  if (-not $mlReady) {
    try {
      $rm = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/ml/metrics" -TimeoutSec 2 -UseBasicParsing
      if ($rm.StatusCode -eq 200) { $mlReady = $true }
    } catch {}
  }
  if (-not $webReady) {
    try {
      $rw = Invoke-WebRequest -Uri "http://127.0.0.1:3000/login" -TimeoutSec 2 -UseBasicParsing
      if ($rw.StatusCode -eq 200) { $webReady = $true }
    } catch {}
  }
  if ($mlReady -and $webReady) { break }
  Start-Sleep -Seconds 1
}

if ($mlReady) {
  try {
    Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/rag/embed" -Method Post -ContentType "application/json" -Body '{"texts":["warm up"],"is_query":true}' -TimeoutSec 15 -UseBasicParsing | Out-Null
    Write-Host "[OK] Local MiniLM 768d embedding warmed up."
  } catch {}
}

if ($OllamaStartedOrUp) {
  try {
    $ollamaReady = $false
    for ($j = 0; $j -lt 8; $j++) {
      try {
        $rt = Invoke-WebRequest -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 -UseBasicParsing
        if ($rt.StatusCode -eq 200) {
          $tagsJson = $rt.Content | ConvertFrom-Json
          $names = @($tagsJson.models | ForEach-Object { [string]$_.name })
          $warmModel = $null
          if ($names -contains $TargetOllamaModel -or $names -contains "$TargetOllamaModel`:latest") {
            $warmModel = $TargetOllamaModel
          } elseif ($names -contains "qwen2.5:3b" -or $names -contains "qwen2.5:3b`:latest") {
            $warmModel = "qwen2.5:3b"
          }
          if ($warmModel) {
            $warmBody = (@{ model = $warmModel; messages = @(); keep_alive = "15m" } | ConvertTo-Json -Compress)
            Invoke-WebRequest -Uri "http://127.0.0.1:11434/api/chat" -Method Post -ContentType "application/json" -Body $warmBody -TimeoutSec 20 -UseBasicParsing | Out-Null
            Write-Host "[OK] Ollama model '$warmModel' warmed up into memory."
          }
          $ollamaReady = $true
          break
        }
      } catch {}
      Start-Sleep -Seconds 1
    }
    if (-not $ollamaReady) {
      Write-Host "[INFO] Ollama chưa phản hồi trên cổng 11434; bỏ qua bước warm-up."
    }
  } catch {}
}

Write-Host "[OPEN] Opening http://localhost:3000 in default browser..."
Start-Process "http://localhost:3000"
Write-Host "=== ALL READY! Double-click stop-app.bat when you want to stop the servers. ==="
