# ArthSetu Architecture

## System Overview

ArthSetu is a privacy-first, offline-capable conversation assistant for deaf and hard-of-hearing users. The system runs entirely on local hardware with no cloud dependencies.

```
┌─────────────────────────────────────────────────────────────────┐
│                        LAPTOP (AI Backend)                       │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                     FastAPI Application                      │ │
│  │  ┌───────────────┐  ┌───────────────┐  ┌────────────────┐  │ │
│  │  │   Whisper     │  │    LLaMA      │  │    MiniLM     │  │ │
│  │  │  (STT GPU)    │  │  (LLM GPU)    │  │  (Embed CPU)  │  │ │
│  │  └───────────────┘  └───────────────┘  └────────────────┘  │ │
│  │              │                │                │            │ │
│  │              └────────────────┼────────────────┘            │ │
│  │                               │                             │ │
│  │                        GPU Lock (Mutex)                     │ │
│  │                               │                             │ │
│  │  ┌───────────────────────────────────────────────────────┐  │ │
│  │  │              Session Manager / Memory Store            │  │ │
│  │  └───────────────────────────────────────────────────────┘  │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                               │                                   │
│                           WebSocket + REST                        │
│                               │                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                     Nginx (TLS + Proxy)                      │ │
│  └─────────────────────────────────────────────────────────────┘ │
└───────────────────────────────│─────────────────────────────────┘
                                │
                           LAN / WiFi
                                │
┌───────────────────────────────│─────────────────────────────────┐
│                        PHONE (PWA Client)                        │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                     React PWA Application                    │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │ │
│  │  │ Live        │  │ Response    │  │  Memory / History  │  │ │
│  │  │ Captions    │  │ Suggestions │  │                    │  │ │
│  │  └─────────────┘  └─────────────┘  └─────────────────────┘  │ │
│  └─────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

### Live Captions Flow

1. Phone captures microphone audio (16kHz mono PCM)
2. Audio chunks sent via WebSocket to laptop
3. Whisper transcribes audio in real-time
4. Transcript streamed back to phone
5. Session saved to disk for history

### Suggestions Flow

1. User asks "What should I say?"
2. Phone sends last utterance + context to backend
3. LLaMA generates contextual response options
4. Suggestions returned to phone for display

### Memory Flow

1. Session ends → transcript chunked and embedded
2. Embeddings stored in ChromaDB vector store
3. User searches via natural language query
4. MiniLM embeds query, vector search returns relevant memories

## GPU Memory Management

| Model | VRAM Usage | Notes |
|-------|------------|-------|
| Whisper Large-v3 | ~3.0 GB | CTranslate2 float16 |
| LLaMA 3.2 3B | ~2.5 GB | GGUF Q4_K_M |
| MiniLM | 0 GB | Runs on CPU |
| **Total** | **~5.5 GB** | Within 8GB budget |

GPU operations are serialized via async mutex to prevent OOM errors.
