# ArthSetu Development Environment Setup (Windows)
# Run this script first: .\scripts\setup.ps1

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "ArthSetu Setup Script" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# Check Python
Write-Host "Checking Python..." -ForegroundColor Yellow
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
    Write-Host "ERROR: Python not found. Please install Python 3.10+." -ForegroundColor Red
    exit 1
}
Write-Host "  Found: $(python --version)" -ForegroundColor Green

# Check Node.js
Write-Host "Checking Node.js..." -ForegroundColor Yellow
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host "ERROR: Node.js not found. Please install Node.js 18+." -ForegroundColor Red
    exit 1
}
Write-Host "  Found: node $(node --version)" -ForegroundColor Green

# Setup Backend
Write-Host ""
Write-Host "Setting up Backend..." -ForegroundColor Yellow
Push-Location backend

# Create virtual environment
if (-not (Test-Path "venv")) {
    Write-Host "  Creating virtual environment..."
    python -m venv venv
}

# Activate and install dependencies
Write-Host "  Installing dependencies..."
.\venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
pip install -r requirements-dev.txt

Pop-Location
Write-Host "  Backend setup complete!" -ForegroundColor Green

# Setup Frontend
Write-Host ""
Write-Host "Setting up Frontend..." -ForegroundColor Yellow
Push-Location frontend

Write-Host "  Installing dependencies..."
npm install

Pop-Location
Write-Host "  Frontend setup complete!" -ForegroundColor Green

# Create .env files
Write-Host ""
Write-Host "Creating environment files..." -ForegroundColor Yellow

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "  Created .env from .env.example" -ForegroundColor Green
}

if (-not (Test-Path "frontend\.env")) {
    Copy-Item "frontend\.env.example" "frontend\.env"
    Write-Host "  Created frontend\.env from frontend\.env.example" -ForegroundColor Green
}

Write-Host ""
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "Setup Complete!" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Download models: cd backend && python scripts\download_models.py"
Write-Host "  2. Start development: .\scripts\dev.ps1"
Write-Host ""
