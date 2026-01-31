"""Session schemas."""

from typing import List, Optional

from pydantic import BaseModel


class TranscriptEntry(BaseModel):
    """A single transcript entry."""

    text: str
    timestamp: str
    speaker: str = "other"
    confidence: float = 1.0


class SessionSummary(BaseModel):
    """Brief session info for listing."""

    id: str
    created_at: str
    updated_at: str
    title: Optional[str] = None
    entry_count: int
    is_active: bool


class SessionDetail(BaseModel):
    """Full session details."""

    id: str
    created_at: str
    updated_at: str
    title: Optional[str] = None
    transcript: List[TranscriptEntry]
    context_summary: str
    is_active: bool


class SessionCreate(BaseModel):
    """Create session request."""

    title: Optional[str] = None
