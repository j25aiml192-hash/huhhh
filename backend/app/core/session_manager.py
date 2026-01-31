"""
Session Manager

Manages conversation sessions with full transcript history.
Handles creation, retrieval, persistence, and cleanup of sessions.
"""

import json
import uuid
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional

from app.config import settings


@dataclass
class TranscriptEntry:
    """Single entry in conversation transcript."""

    text: str
    timestamp: datetime
    speaker: str = "other"  # "user" or "other"
    confidence: float = 1.0

    def to_dict(self) -> dict:
        """Convert to dictionary for JSON serialization."""
        return {
            "text": self.text,
            "timestamp": self.timestamp.isoformat(),
            "speaker": self.speaker,
            "confidence": self.confidence,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "TranscriptEntry":
        """Create from dictionary."""
        return cls(
            text=data["text"],
            timestamp=datetime.fromisoformat(data["timestamp"]),
            speaker=data.get("speaker", "other"),
            confidence=data.get("confidence", 1.0),
        )


@dataclass
class Session:
    """Conversation session with full transcript."""

    id: str
    created_at: datetime
    updated_at: datetime
    transcript: List[TranscriptEntry] = field(default_factory=list)
    context_summary: str = ""
    is_active: bool = True
    title: Optional[str] = None

    def add_entry(self, text: str, speaker: str = "other", confidence: float = 1.0) -> None:
        """Add a new transcript entry."""
        entry = TranscriptEntry(
            text=text,
            timestamp=datetime.now(),
            speaker=speaker,
            confidence=confidence,
        )
        self.transcript.append(entry)
        self.updated_at = datetime.now()

    def get_recent_context(self, max_entries: int = 20) -> str:
        """Get recent transcript as context string."""
        recent = self.transcript[-max_entries:]
        return "\n".join(f"{e.speaker}: {e.text}" for e in recent)

    def get_context_hint(self) -> str:
        """Get a short context hint for Whisper transcription."""
        if not self.transcript:
            return ""
        # Use last few entries as context
        recent = self.transcript[-3:]
        return " ".join(e.text for e in recent)[:200]

    def to_dict(self) -> dict:
        """Convert to dictionary for JSON serialization."""
        return {
            "id": self.id,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "transcript": [e.to_dict() for e in self.transcript],
            "context_summary": self.context_summary,
            "is_active": self.is_active,
            "title": self.title,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "Session":
        """Create from dictionary."""
        return cls(
            id=data["id"],
            created_at=datetime.fromisoformat(data["created_at"]),
            updated_at=datetime.fromisoformat(data["updated_at"]),
            transcript=[TranscriptEntry.from_dict(e) for e in data.get("transcript", [])],
            context_summary=data.get("context_summary", ""),
            is_active=data.get("is_active", True),
            title=data.get("title"),
        )


class SessionManager:
    """Manages conversation sessions."""

    def __init__(self, session_dir: Optional[Path] = None) -> None:
        self._session_dir = session_dir or settings.data_path / "sessions"
        self._session_dir.mkdir(parents=True, exist_ok=True)
        self._sessions: Dict[str, Session] = {}

    def create(self) -> Session:
        """Create a new session."""
        session_id = str(uuid.uuid4())
        now = datetime.now()
        session = Session(
            id=session_id,
            created_at=now,
            updated_at=now,
        )
        self._sessions[session_id] = session
        return session

    def get(self, session_id: str) -> Optional[Session]:
        """Get session by ID, loading from disk if necessary."""
        if session_id in self._sessions:
            return self._sessions[session_id]

        # Try loading from disk
        session_path = self._session_dir / f"{session_id}.json"
        if session_path.exists():
            with open(session_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                session = Session.from_dict(data)
                self._sessions[session_id] = session
                return session

        return None

    def get_or_create(self, session_id: Optional[str] = None) -> Session:
        """Get existing session or create new one."""
        if session_id:
            session = self.get(session_id)
            if session:
                return session
        return self.create()

    def save(self, session: Session) -> None:
        """Persist session to disk."""
        session_path = self._session_dir / f"{session.id}.json"
        with open(session_path, "w", encoding="utf-8") as f:
            json.dump(session.to_dict(), f, indent=2)

    def mark_inactive(self, session_id: str) -> None:
        """Mark session as inactive and save."""
        session = self.get(session_id)
        if session:
            session.is_active = False
            session.updated_at = datetime.now()
            self.save(session)

    def delete(self, session_id: str) -> bool:
        """Delete session from memory and disk."""
        # Remove from memory
        if session_id in self._sessions:
            del self._sessions[session_id]

        # Remove from disk
        session_path = self._session_dir / f"{session_id}.json"
        if session_path.exists():
            session_path.unlink()
            return True
        return False

    def list_sessions(self, limit: int = 50) -> List[Session]:
        """List recent sessions."""
        sessions = []
        for session_file in sorted(
            self._session_dir.glob("*.json"),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )[:limit]:
            session_id = session_file.stem
            session = self.get(session_id)
            if session:
                sessions.append(session)
        return sessions


# Global session manager instance
session_manager = SessionManager()
