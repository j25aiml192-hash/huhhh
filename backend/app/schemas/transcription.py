"""Transcription schemas."""

from typing import List, Optional

from pydantic import BaseModel


class TranscriptionSegment(BaseModel):
    """A segment of transcribed audio."""

    start: float
    end: float
    text: str


class TranscriptionResult(BaseModel):
    """Complete transcription result."""

    text: str
    segments: List[TranscriptionSegment] = []
    language: str = "en"
    confidence: float = 1.0
    is_partial: bool = False


class TranscriptionRequest(BaseModel):
    """Request for transcription."""

    context_hint: Optional[str] = None
