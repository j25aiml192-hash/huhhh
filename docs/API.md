# ArthSetu API Contracts

> **Frontend Integration Guide**  
> This document defines all API contracts for frontend developers.
> All endpoints are relative to `https://<laptop-ip>`.

---

## Quick Reference

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/health/` | GET | Basic health check |
| `/health/ready` | GET | Model readiness |
| `/health/models` | GET | Detailed model status |
| `/health/queue` | GET | Inference queue status |
| `/api/sessions/` | POST | Create session |
| `/api/sessions/` | GET | List sessions |
| `/api/sessions/{id}` | GET | Get session details |
| `/api/sessions/{id}/end` | POST | End session |
| `/api/sessions/{id}` | DELETE | Delete session |
| `/api/suggest/` | POST | Get suggestions |
| `/api/suggest/quick` | POST | Quick suggestions |
| `/api/memory/search` | POST/GET | Search memories |
| `/api/memory/stats` | GET | Memory stats |
| `/ws/transcribe/{session_id}` | WS | Real-time transcription |

---

## REST Endpoints

### Health Checks

#### `GET /health/`
**Purpose**: Basic liveness check

**Response** (200):
```json
{
  "status": "healthy"
}
```

---

#### `GET /health/ready`
**Purpose**: Check if models are loaded and ready

**Response** (200):
```json
{
  "status": "ready",
  "models": {
    "whisper": "loaded",
    "llm": "loaded",
    "embeddings": "loaded",
    "all_loaded": true,
    "load_duration_ms": 12345
  }
}
```

**Frontend Usage**: Poll on app startup until `status == "ready"`

---

### Sessions

#### `POST /api/sessions/`
**Purpose**: Create a new conversation session

**Request**:
```json
{
  "title": "Meeting with John"  // optional
}
```

**Response** (200):
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "created_at": "2025-01-31T12:00:00Z",
  "updated_at": "2025-01-31T12:00:00Z",
  "title": "Meeting with John",
  "entry_count": 0,
  "state": "CREATED",
  "is_active": false
}
```

---

#### `GET /api/sessions/`
**Purpose**: List recent sessions

**Query Params**:
- `limit` (int, default 50): Max sessions to return

**Response** (200):
```json
[
  {
    "id": "...",
    "created_at": "...",
    "updated_at": "...",
    "title": "...",
    "entry_count": 42,
    "state": "ENDED",
    "is_active": false
  }
]
```

---

#### `GET /api/sessions/{session_id}`
**Purpose**: Get session with full transcript

**Response** (200):
```json
{
  "id": "...",
  "created_at": "...",
  "updated_at": "...",
  "title": "...",
  "entry_count": 42,
  "state": "ENDED",
  "is_active": false,
  "transcript": [
    {
      "text": "Hello, how are you?",
      "timestamp": "2025-01-31T12:00:00Z",
      "speaker": "other",
      "confidence": 0.95,
      "is_partial": false
    }
  ],
  "context_summary": ""
}
```

---

#### `POST /api/sessions/{session_id}/end`
**Purpose**: End session and trigger memory indexing

**Response** (200):
```json
{
  "status": "ended",
  "session_id": "...",
  "entry_count": 42
}
```

---

### Suggestions

#### `POST /api/suggest/`
**Purpose**: Generate contextual response suggestions

**Request**:
```json
{
  "last_utterance": "What do you think about that?",
  "context": "We were discussing the budget.",  // optional
  "session_id": "...",  // optional - uses session context
  "n_suggestions": 3
}
```

**Response** (200):
```json
{
  "suggestions": [
    "I think we should review the numbers first.",
    "That sounds reasonable to me.",
    "Could you elaborate on that point?"
  ],
  "session_id": "...",
  "model_used": true,
  "generation_ms": 250
}
```

---

#### `POST /api/suggest/quick?last_utterance=Hello`
**Purpose**: Quick suggestions without context

**Response** (200):
```json
{
  "suggestions": ["Hi!", "Hello, nice to meet you.", "Hey there!"]
}
```

---

### Memory

#### `POST /api/memory/search`
**Purpose**: Semantic search over stored memories

**Request**:
```json
{
  "query": "What did we decide about the deadline?",
  "n_results": 5,
  "session_id": null,  // optional filter
  "category": null     // optional: "decision", "name", "important", "general"
}
```

**Response** (200):
```json
{
  "results": [
    {
      "id": "...",
      "text": "We decided to push the deadline to March 15.",
      "session_id": "...",
      "timestamp": "2025-01-31T12:00:00Z",
      "category": "decision",
      "score": 0.87
    }
  ],
  "query": "What did we decide about the deadline?",
  "total_memories": 156
}
```

---

#### `GET /api/memory/stats`
**Purpose**: Get memory store statistics

**Response** (200):
```json
{
  "total_memories": 156,
  "status": "ready"
}
```

---

## WebSocket Protocol

### `WS /ws/transcribe/{session_id}`

**Purpose**: Real-time speech-to-text streaming

**Connection**:
```
wss://<laptop-ip>/ws/transcribe/550e8400-e29b-41d4-a716-446655440000
```

---

#### Client → Server

**Format**: Binary frames containing raw audio

**Audio Format**:
- Sample rate: 16000 Hz
- Channels: 1 (mono)
- Bit depth: 16-bit signed integer (int16)
- Encoding: PCM (little-endian)

**Chunk Size**: ~500ms of audio (16000 bytes)

---

#### Server → Client

**Format**: JSON text frames

**Message Types**:

##### Transcription
```json
{
  "type": "transcription",
  "text": "Hello, how are you?",
  "is_partial": false,
  "confidence": 0.95,
  "session_id": "..."
}
```
- `is_partial: true` = interim result, may change
- `is_partial: false` = final result, committed to transcript

##### Status
```json
{
  "type": "status",
  "status": "connected",
  "session_id": "..."
}
```

##### Error
```json
{
  "type": "error",
  "message": "Transcription timeout",
  "session_id": "..."
}
```

---

## Error Handling

All endpoints return errors in this format:

```json
{
  "error": "Error type",
  "detail": "Human-readable description"
}
```

**HTTP Status Codes**:
- `200` - Success
- `400` - Bad request (invalid input)
- `404` - Not found (session/memory)
- `500` - Server error (inference failed)
- `503` - Service unavailable (models not loaded)

---

## Frontend Integration Checklist

- [ ] Check `/health/ready` on startup
- [ ] Create session before starting live captions
- [ ] Send 500ms audio chunks via WebSocket
- [ ] Handle both partial and final transcripts
- [ ] End session when done (triggers memory indexing)
- [ ] Handle WebSocket reconnection gracefully
- [ ] Show offline state when backend unreachable
