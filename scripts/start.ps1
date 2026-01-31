# ArthSetu Backend Startup Script (Windows PowerShell)
# Usage: .\start.ps1
#
# Prerequisites:
#   - Python 3.10+ with venv in backend/venv
#   - Models downloaded to backend/models
#   - NVIDIA GPU with CUDA

param(
    [switch]$Reload,      # Enable hot reload
    [int]$Port = 8000,    # Backend port
    [switch]$Debug        # Debug logging
)

$ErrorActionPreference = "Stop"

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  ArthSetu Backend Startup" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan

# Check GPU
Write-Host "`nChecking NVIDIA GPU..." -ForegroundColor Yellow
try {
    $gpu = nvidia-smi --query-gpu=name, memory.total --format=csv, noheader
    Write-Host "  Found: $gpu" -ForegroundColor Green
}
catch {
    Write-Host "  WARNING: nvidia-smi not found. GPU might not work." -ForegroundColor Red
}

# Navigate to backend
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $ScriptDir ".." "backend"
Set-Location $BackendDir

# Check models
Write-Host "`nChecking models..." -ForegroundColor Yellow
$ModelsDir = Join-Path $BackendDir "models"

if (-not (Test-Path $ModelsDir)) {
    Write-Host "  ERROR: Models directory not found!" -ForegroundColor Red
    Write-Host "  Run: python scripts/download_models.py" -ForegroundColor Yellow
    exit 1
}

$ModelCount = (Get-ChildItem $ModelsDir -Directory).Count + (Get-ChildItem $ModelsDir -File -Filter "*.gguf").Count
Write-Host "  Found $ModelCount model(s)" -ForegroundColor Green

# Activate venv
Write-Host "`nActivating virtual environment..." -ForegroundColor Yellow
$VenvActivate = Join-Path $BackendDir "venv" "Scripts" "Activate.ps1"

if (Test-Path $VenvActivate) {
    . $VenvActivate
    Write-Host "  Activated: venv" -ForegroundColor Green
}
else {
    Write-Host "  WARNING: venv not found, using system Python" -ForegroundColor Yellow
}

# Build uvicorn command
$UvicornArgs = @(
    "-m", "uvicorn",
    "app.main:app",
    "--host", "0.0.0.0",
    "--port", $Port,
    "--workers", "1",
    "--log-level", $(if ($Debug) { "debug" } else { "info" })
)

if ($Reload) {
    $UvicornArgs += "--reload"
}

# Get local IP for phone connection
Write-Host "`nNetwork Configuration:" -ForegroundColor Yellow
$LocalIP = (Get-NetIPAddress -AddressFamily IPv4 | 
    Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.*" } | 
    Select-Object -First 1).IPAddress

Write-Host "  Local IP: $LocalIP" -ForegroundColor Cyan
Write-Host "  Backend URL: http://${LocalIP}:${Port}" -ForegroundColor Cyan
Write-Host "  WebSocket: ws://${LocalIP}:${Port}/ws/transcribe/{session_id}" -ForegroundColor Cyan

# Start backend
Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "  Starting Uvicorn..." -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

try {
    python @UvicornArgs
}
finally {
    Write-Host "`nBackend stopped." -ForegroundColor Yellow
}
