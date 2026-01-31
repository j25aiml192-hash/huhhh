# ArthSetu

> **Privacy-first, offline-capable conversation assistant for deaf and hard-of-hearing users**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Overview

ArthSetu is a Progressive Web App (PWA) that enables real participation in conversations through:

- **Live Speech-to-Text Captions** — Real-time transcription powered by Whisper
- **Smart Response Suggestions** — "What should I say?" powered by local LLaMA
- **Session History** — Review past conversations
- **Memory Recall** — Search for decisions, names, and important moments

All AI inference runs **locally on your laptop** — no cloud, no data leaks, complete privacy.

## Architecture

```
┌─────────────────┐         LAN/WiFi         ┌─────────────────────────┐
│   Phone (PWA)   │ ◄──────────────────────► │   Laptop (AI Backend)   │
│   - Captions    │      WebSocket + HTTPS   │   - Whisper STT         │
│   - Suggestions │                          │   - LLaMA Suggestions   │
│   - History     │                          │   - MiniLM Embeddings   │
└─────────────────┘                          └─────────────────────────┘
```

## Hardware Requirements

| Component | Minimum |
|-----------|---------|
| RAM | 16 GB (24 GB recommended) |
| GPU | NVIDIA GPU with 8 GB VRAM |
| Storage | 15 GB for models |

## Quick Start

### 1. Clone & Setup

```bash
git clone https://github.com/j25aiml192-hash/ArthSetu.git
cd arthsetu

# Windows
.\scripts\setup.ps1

# Linux/macOS
./scripts/setup.sh
```

### 2. Download Models

```bash
cd backend
python scripts/download_models.py
```

### 3. Start Development Server

```bash
# Windows
.\scripts\dev.ps1

# Linux/macOS
./scripts/dev.sh
```

### 4. Connect Phone

1. Ensure phone and laptop are on the same WiFi
2. Find laptop IP: `ipconfig` (Windows) or `ip addr` (Linux)
3. Open `https://<laptop-ip>` on phone browser
4. Accept the self-signed certificate warning
5. Install as PWA via "Add to Home Screen"

## Project Structure

```
arthsetu/
├── backend/          # FastAPI + AI inference
├── frontend/         # Vite PWA (React + TypeScript)
├── nginx/            # Reverse proxy config
├── docs/             # Documentation
└── scripts/          # Setup & dev scripts
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Accessibility](docs/ACCESSIBILITY.md)
- [Models](docs/MODELS.md)
- [Security](docs/SECURITY.md)

## Tech Stack

**Backend**: FastAPI, Uvicorn, faster-whisper, llama-cpp-python, sentence-transformers, ChromaDB

**Frontend**: React, TypeScript, Vite, Zustand, PWA

**Infrastructure**: Nginx, Self-signed TLS

## Privacy Guarantees

- ✅ All inference runs locally
- ✅ No cloud API calls
- ✅ No telemetry or analytics
- ✅ Data never leaves your network
- ✅ Complete session deletion supported

## License

MIT License - see [LICENSE](LICENSE) for details.

---

Built for accessibility. Built for privacy. Built to win.
