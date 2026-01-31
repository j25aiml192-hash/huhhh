# ArthSetu API Reference

## Base URL

```
https://<laptop-ip>/api
```

## Endpoints

### Health

#### GET /health/
Basic health check.

**Response:**
```json
{ "status": "healthy" }
```

#### GET /health/ready
Readiness check - verifies models are loaded.

**Response:**
```json
{
  "status": "ready",
  "models": {
    "whisper": true,
    "llm": true,
    "embeddings": true,
    "all_loaded": true
  }
}
```

---

### Transcription

#### POST /api/transcribe/
Transcribe an audio file.

**Request:** `multipart/form-data`
- `audio`: Audio file (WAV, MP3, etc.)
- `context_hint`: Optional context for accuracy

**Response:**
```json
{
  "text": "Hello, how are you?",
  "segments": [
    { "start": 0.0, "end": 1.5, "text": "Hello, how are you?" }
  ],
  "language": "en",
  "confidence": 0.95,
  "is_partial": false
}
```

---

### Suggestions

#### POST /api/suggest/
Generate response suggestions.

**Request:**
```json
{
  "last_utterance": "What do you think about the project?",
  "context": "We were discussing the quarterly budget...",
  "n_suggestions": 3
}
```

**Response:**
```json
{
  "suggestions": [
    "I think we should prioritize the main features first.",
    "Could you tell me more about the timeline?",
    "I'd need to review the numbers before deciding."
  ]
}
```

---

### Sessions

#### POST /api/sessions/
Create a new session.

**Response:**
```json
{
  "id": "uuid",
  "created_at": "2025-01-31T12:00:00Z",
  "updated_at": "2025-01-31T12:00:00Z",
  "entry_count": 0,
  "is_active": true
}
```

#### GET /api/sessions/
List recent sessions.

#### GET /api/sessions/{session_id}
Get session details with transcript.

#### DELETE /api/sessions/{session_id}
Delete session and associated memories.

---

### Memory

#### POST /api/memory/search
Search memories semantically.

**Request:**
```json
{
  "query": "What was the decision about the budget?",
  "n_results": 5
}
```

**Response:**
```json
{
  "results": [
    {
      "id": "uuid",
      "text": "We decided to allocate 40% to marketing.",
      "session_id": "uuid",
      "category": "decision",
      "score": 0.87
    }
  ],
  "query": "What was the decision about the budget?",
  "total_memories": 42
}
```

---

## WebSocket

### WS /ws/transcribe/{session_id}

Real-time speech-to-text streaming.

**Client → Server:** Binary audio chunks (16kHz mono int16 PCM)

**Server → Client:** JSON messages
```json
{ "type": "transcription", "text": "...", "confidence": 0.95, "is_partial": false }
{ "type": "status", "status": "connected", "session_id": "uuid" }
{ "type": "error", "message": "..." }
```
