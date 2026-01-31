# Security & Privacy

## Core Principles

ArthSetu is designed with privacy as a non-negotiable requirement. All data processing happens locally, and no data ever leaves your network.

## Privacy Guarantees

### ✅ Local Processing
All AI inference (speech-to-text, response suggestions, memory search) runs on your laptop. No audio, text, or any user data is sent to external servers.

### ✅ No Cloud Dependencies
The system works entirely offline. No OpenAI, no Google, no third-party APIs. The only network traffic is between your phone and laptop on your local WiFi.

### ✅ No Telemetry
Zero analytics, crash reporting, or usage tracking. We don't collect any data about how you use the app.

### ✅ User-Controlled Data
All session data and memories are stored locally in `backend/data/`. You can view, export, or delete this data at any time.

---

## Data Storage

### Sessions
- Stored as JSON files in `backend/data/sessions/`
- Contains transcript text, timestamps, and metadata
- Automatically saved when session ends

### Memories
- Stored in ChromaDB at `backend/data/memory/`
- Contains text chunks and vector embeddings
- Searchable via natural language queries

### Model Weights
- Stored in `backend/models/`
- Downloaded once, never uploaded anywhere
- Large files are gitignored

---

## Data Deletion

### Delete a Single Session
```bash
DELETE /api/sessions/{session_id}
```
This removes the session file and all associated memory embeddings.

### Delete All Data
```bash
rm -rf backend/data/sessions/*
rm -rf backend/data/memory/*
```

---

## Network Security

### TLS Encryption
All communication between phone and laptop uses HTTPS with TLS 1.2+. Self-signed certificates are used for local development.

### LAN Only
The backend binds to `0.0.0.0` but is only accessible within your local network. No ports are exposed to the internet.

### No Authentication Required
Since the system is local-only and single-user, authentication is not implemented by default. If you need multi-user support, add authentication middleware.

---

## Threat Model

### In Scope
- Protecting against data leakage to the internet
- Ensuring no third-party dependencies for AI
- Keeping all processing on-device

### Out of Scope
- Protection against physical device access
- Multi-user access control (single-user design)
- Protection against local network attacks

---

## Recommendations

1. **Use on trusted networks only** - Don't use on public WiFi
2. **Keep laptop secure** - Enable disk encryption
3. **Regular backups** - Export important memories if needed
4. **Delete when done** - Clean up session data after sensitive conversations
