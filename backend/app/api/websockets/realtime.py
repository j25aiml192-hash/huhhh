"""
Production WebSocket Handler for Real-time Transcription

Handles bidirectional audio streaming with the phone PWA.
Designed for reliability and low latency.
"""

import asyncio
import logging
import time
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from app.core.audio_pipeline import AudioPipeline, audio_bytes_to_numpy
from app.core.inference_queue import Priority, get_inference_queue
from app.core.session_manager import get_session_manager
from app.config import get_settings

logger = logging.getLogger(__name__)

router = APIRouter()


class TranscriptionConnection:
    """
    Manages a single WebSocket connection for transcription.

    Lifecycle:
    1. Connect -> Create session, init audio pipeline
    2. Receive audio -> Buffer, detect speech end, transcribe
    3. Send results -> Stream partial/final transcripts
    4. Disconnect -> Flush buffer, end session
    """

    def __init__(self, websocket: WebSocket, session_id: Optional[str] = None):
        self.websocket = websocket
        self.session_id = session_id
        self._pipeline: Optional[AudioPipeline] = None
        self._active = False
        self._stats = {
            "chunks_received": 0,
            "bytes_received": 0,
            "transcriptions_sent": 0,
            "start_time": 0.0,
        }

    async def initialize(self) -> bool:
        """Initialize the connection."""
        settings = get_settings()

        # Create or resume session
        session_manager = get_session_manager()
        if self.session_id:
            session = await session_manager.get_session(self.session_id)
            if not session:
                # Create new if not found
                session = await session_manager.create_session()
                self.session_id = session.id
        else:
            session = await session_manager.create_session()
            self.session_id = session.id

        # Initialize audio pipeline
        self._pipeline = AudioPipeline(
            sample_rate=settings.audio.sample_rate,
            min_duration_ms=settings.audio.min_transcription_seconds * 1000,
            max_duration_ms=settings.audio.max_buffer_seconds * 1000,
            silence_duration_ms=settings.audio.silence_duration_ms,
            vad_threshold=settings.audio.speech_threshold,
        )

        self._active = True
        self._stats["start_time"] = time.monotonic()

        logger.info(f"WS connection initialized: session={self.session_id}")
        return True

    async def handle_audio(self, audio_bytes: bytes) -> None:
        """
        Process incoming audio chunk.

        Args:
            audio_bytes: Raw int16 PCM audio
        """
        if not self._active or not self._pipeline:
            return

        self._stats["chunks_received"] += 1
        self._stats["bytes_received"] += len(audio_bytes)

        # Ingest audio
        frame = await self._pipeline.ingest(audio_bytes)

        # If frame ready, transcribe
        if frame:
            await self._transcribe_frame(frame.data, is_final=frame.is_final)

    async def _transcribe_frame(self, audio_bytes: bytes, is_final: bool) -> None:
        """Submit transcription to queue and send result."""
        try:
            # Convert to numpy
            audio_np = audio_bytes_to_numpy(audio_bytes)

            # Submit to queue
            queue = get_inference_queue()
            result = await queue.submit(
                task_type="transcribe",
                priority=Priority.TRANSCRIPTION,
                payload={"audio": audio_np, "is_partial": not is_final},
                session_id=self.session_id,
            )

            if result and result.text.strip():
                await self._send_transcription(
                    text=result.text,
                    is_partial=not is_final,
                    confidence=result.confidence,
                )

                # Add to session transcript if final
                if is_final:
                    session_manager = get_session_manager()
                    await session_manager.add_transcript_entry(
                        session_id=self.session_id,
                        text=result.text,
                        speaker="other",
                        confidence=result.confidence,
                        is_partial=False,
                    )

        except asyncio.TimeoutError:
            logger.warning(f"Transcription timeout: session={self.session_id}")
            await self._send_error("Transcription timeout")
        except Exception as e:
            logger.exception(f"Transcription error: {e}")
            await self._send_error("Transcription failed")

    async def _send_transcription(
        self, text: str, is_partial: bool, confidence: float
    ) -> None:
        """Send transcription result to client."""
        if self.websocket.client_state != WebSocketState.CONNECTED:
            return

        try:
            await self.websocket.send_json({
                "type": "transcription",
                "text": text,
                "is_partial": is_partial,
                "confidence": round(confidence, 2),
                "session_id": self.session_id,
            })
            self._stats["transcriptions_sent"] += 1
        except Exception as e:
            logger.error(f"Failed to send transcription: {e}")

    async def _send_status(self, status: str) -> None:
        """Send status message to client."""
        if self.websocket.client_state != WebSocketState.CONNECTED:
            return

        try:
            await self.websocket.send_json({
                "type": "status",
                "status": status,
                "session_id": self.session_id,
            })
        except Exception as e:
            logger.error(f"Failed to send status: {e}")

    async def _send_error(self, message: str) -> None:
        """Send error message to client."""
        if self.websocket.client_state != WebSocketState.CONNECTED:
            return

        try:
            await self.websocket.send_json({
                "type": "error",
                "message": message,
                "session_id": self.session_id,
            })
        except Exception as e:
            logger.error(f"Failed to send error: {e}")

    async def flush_and_close(self) -> None:
        """Flush remaining audio and close."""
        self._active = False

        # Flush any remaining audio
        if self._pipeline:
            frame = await self._pipeline.flush()
            if frame:
                await self._transcribe_frame(frame.data, is_final=True)

        # Log stats
        elapsed = time.monotonic() - self._stats["start_time"]
        logger.info(
            f"WS connection closed: session={self.session_id}, "
            f"duration={elapsed:.1f}s, chunks={self._stats['chunks_received']}, "
            f"bytes={self._stats['bytes_received']}, "
            f"transcriptions={self._stats['transcriptions_sent']}"
        )


@router.websocket("/transcribe/{session_id}")
async def websocket_transcribe(websocket: WebSocket, session_id: Optional[str] = None):
    """
    WebSocket endpoint for real-time transcription.

    Protocol:
    - Client sends: Binary audio chunks (16kHz mono int16 PCM)
    - Server sends: JSON messages (transcription, status, error)

    Message Types:
    {
        "type": "transcription",
        "text": "Hello world",
        "is_partial": false,
        "confidence": 0.95,
        "session_id": "uuid"
    }
    {
        "type": "status",
        "status": "connected" | "disconnected",
        "session_id": "uuid"
    }
    {
        "type": "error",
        "message": "Error description",
        "session_id": "uuid"
    }
    """
    await websocket.accept()

    connection = TranscriptionConnection(websocket, session_id)

    try:
        # Initialize
        if not await connection.initialize():
            await websocket.close(code=1011, reason="Initialization failed")
            return

        # Send connected status
        await connection._send_status("connected")

        # Main receive loop
        while True:
            try:
                # Receive binary audio
                data = await websocket.receive_bytes()
                await connection.handle_audio(data)

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"WS receive error: {e}")
                break

    finally:
        await connection.flush_and_close()


# Register transcription handler with inference queue
async def _transcribe_handler(payload: dict, session_id: str | None):
    """Handler for transcription tasks in queue."""
    from app.inference.whisper_engine import get_whisper_engine

    engine = get_whisper_engine()
    result = await engine.transcribe(
        audio=payload["audio"],
        is_partial=payload.get("is_partial", False),
    )
    return result


def setup_handlers():
    """Register inference handlers. Called during startup."""
    queue = get_inference_queue()
    queue.register_handler("transcribe", _transcribe_handler)
