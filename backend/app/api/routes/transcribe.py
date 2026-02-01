"""
Transcription Endpoints

REST API for audio transcription (non-streaming).
For real-time streaming, use the WebSocket endpoint.
"""

from fastapi import APIRouter, File, UploadFile

from app.core.gpu_lock import get_gpu_lock
from app.inference.whisper_engine import get_whisper_engine

router = APIRouter()


@router.post("/")
async def transcribe_audio(
    audio: UploadFile = File(..., description="Audio file (WAV, MP3, etc.)"),
    context_hint: str = "",
):
    """
    Transcribe an audio file.

    For real-time streaming transcription, use the WebSocket at /ws/transcribe/{session_id}.

    Args:
        audio: Audio file to transcribe
        context_hint: Optional context for improved accuracy

    Returns:
        Transcription result with text, segments, and confidence
    """
    # Read audio data
    audio_data = await audio.read()

    # Acquire GPU lock for thread-safe inference
    gpu_lock = get_gpu_lock()
    whisper = get_whisper_engine()

    async with gpu_lock:
        result = await whisper.transcribe(
            audio_data,
            prompt=context_hint if context_hint else "",
        )

    return result.to_dict()


@router.post("/chunk")
async def transcribe_chunk(
    audio_chunk: bytes,
    context_hint: str = "",
):
    """
    Transcribe a raw audio chunk (internal use).

    Expects 16kHz mono int16 PCM audio.
    """
    gpu_lock = get_gpu_lock()
    whisper = get_whisper_engine()

    async with gpu_lock:
        result = await whisper.transcribe(
            audio_chunk,
            prompt=context_hint if context_hint else "",
            is_partial=True,
        )

    return result.to_dict()
