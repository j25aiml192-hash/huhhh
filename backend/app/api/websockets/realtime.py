"""
Real-time WebSocket Handler

WebSocket endpoint for live speech-to-text captions.
Handles bidirectional audio streaming and transcription.
"""

import asyncio
import json
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.gpu_lock import gpu_lock
from app.core.session_manager import session_manager
from app.inference.whisper_engine import whisper_engine

router = APIRouter()


class TranscriptionWebSocket:
    """Handles a single WebSocket transcription session."""

    def __init__(self, websocket: WebSocket, session_id: str) -> None:
        self.websocket = websocket
        self.session_id = session_id
        self.session = session_manager.get_or_create(session_id)
        self._audio_buffer = bytearray()
        self._is_active = False

    async def accept(self) -> None:
        """Accept the WebSocket connection."""
        await self.websocket.accept()
        self._is_active = True
        await self._send_status("connected")

    async def close(self) -> None:
        """Close the connection and save session."""
        self._is_active = False
        session_manager.mark_inactive(self.session_id)
        session_manager.save(self.session)

    async def process_audio(self, audio_data: bytes) -> None:
        """
        Process incoming audio chunk.

        Buffers audio and triggers transcription when enough data accumulates.
        """
        self._audio_buffer.extend(audio_data)

        # Process when buffer has ~1 second of audio (16kHz * 2 bytes = 32000)
        if len(self._audio_buffer) >= 32000:
            await self._transcribe_buffer()

    async def _transcribe_buffer(self) -> None:
        """Transcribe accumulated audio buffer."""
        if not self._audio_buffer:
            return

        audio_bytes = bytes(self._audio_buffer)
        self._audio_buffer.clear()

        try:
            # Acquire GPU lock
            async with gpu_lock:
                result = whisper_engine.transcribe_stream(
                    audio_chunk=audio_bytes,
                    context_hint=self.session.get_context_hint(),
                )

            if result.text.strip():
                # Add to session transcript
                self.session.add_entry(
                    text=result.text,
                    speaker="other",
                    confidence=result.confidence,
                )

                # Send to client
                await self._send_transcription(result)

        except Exception as e:
            await self._send_error(str(e))

    async def _send_transcription(self, result) -> None:
        """Send transcription result to client."""
        await self.websocket.send_json({
            "type": "transcription",
            "text": result.text,
            "confidence": result.confidence,
            "is_partial": result.is_partial,
            "segments": result.segments,
        })

    async def _send_status(self, status: str) -> None:
        """Send status message to client."""
        await self.websocket.send_json({
            "type": "status",
            "status": status,
            "session_id": self.session_id,
        })

    async def _send_error(self, message: str) -> None:
        """Send error message to client."""
        await self.websocket.send_json({
            "type": "error",
            "message": message,
        })

    async def flush(self) -> None:
        """Flush any remaining audio in buffer."""
        if self._audio_buffer:
            await self._transcribe_buffer()


@router.websocket("/transcribe/{session_id}")
async def transcribe_stream(websocket: WebSocket, session_id: str):
    """
    WebSocket endpoint for real-time speech-to-text.

    Protocol:
        Client → Server: Binary audio chunks (16kHz, mono, int16 PCM)
        Server → Client: JSON messages:
            - { "type": "transcription", "text": "...", "confidence": 0.95 }
            - { "type": "status", "status": "connected" }
            - { "type": "error", "message": "..." }
    """
    handler = TranscriptionWebSocket(websocket, session_id)

    try:
        await handler.accept()

        # Main message loop
        while True:
            try:
                # Receive audio data (binary)
                message = await websocket.receive()

                if "bytes" in message:
                    await handler.process_audio(message["bytes"])
                elif "text" in message:
                    # Handle control messages
                    data = json.loads(message["text"])
                    if data.get("action") == "flush":
                        await handler.flush()
                    elif data.get("action") == "ping":
                        await websocket.send_json({"type": "pong"})

            except WebSocketDisconnect:
                break

    finally:
        await handler.flush()
        await handler.close()


@router.websocket("/ping")
async def ping_websocket(websocket: WebSocket):
    """Simple ping endpoint for connection testing."""
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_text(f"pong: {data}")
    except WebSocketDisconnect:
        pass
