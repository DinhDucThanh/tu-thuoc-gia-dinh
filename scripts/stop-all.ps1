$ErrorActionPreference = "SilentlyContinue"

Write-Host "=== TU THUOC GIA DINH - STOPPING SERVERS ==="
$conns = Get-NetTCPConnection -LocalPort 8000, 3000 -State Listen -ErrorAction SilentlyContinue
$pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique

if (-not $pids) {
  Write-Host "[INFO] No server processes found listening on ports 8000 or 3000."
  exit 0
}

foreach ($procId in $pids) {
  if ($procId -gt 0) {
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    $pname = if ($proc) { $proc.ProcessName } else { "unknown" }
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    Write-Host "[STOPPED] PID=$procId ($pname)"
  }
}

Write-Host "=== DONE ==="
