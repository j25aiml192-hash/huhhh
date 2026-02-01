"""
Session State Machine

Deterministic session lifecycle with explicit state transitions.
Each session is isolated and self-contained.
"""

import asyncio
import json
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum, auto
from pathlib import Path
from typing import Optional
from uuid import uuid4

logger = logging.getLogger(__name__)


class SessionState(Enum):
    """Explicit session states."""

    CREATED = auto()  # Session created, not yet active
    ACTIVE = auto()  # Actively receiving audio
    PAUSED = auto()  # Temporarily paused
    ENDING = auto()  # Cleanup in progress
    ENDED = auto()  # Fully closed, ready for memory extraction
    ERROR = auto()  # Error state


@dataclass
class TranscriptEntry:
    """A single transcript entry."""

    text: str
    timestamp: datetime
    speaker: str = "other"  # "user" or "other"
    confidence: float = 1.0
    is_partial: bool = False

    def to_dict(self) -> dict:
        return {
            "text": self.text,
            "timestamp": self.timestamp.isoformat(),
            "speaker": self.speaker,
            "confidence": self.confidence,
            "is_partial": self.is_partial,
        }


@dataclass
class Session:
    """Session data container."""

    id: str
    state: SessionState = SessionState.CREATED
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    title: Optional[str] = None
    transcript: list[TranscriptEntry] = field(default_factory=list)
    context_summary: str = ""
    metadata: dict = field(default_factory=dict)

    def add_transcript(self, entry: TranscriptEntry) -> None:
        """Add a transcript entry."""
        self.transcript.append(entry)
        self.updated_at = datetime.now(timezone.utc)

    def get_recent_context(self, max_entries: int = 10) -> str:
        """Get recent transcript as context string."""
        recent = self.transcript[-max_entries:]
        lines = []
        for entry in recent:
            if not entry.is_partial:
                prefix = "User:" if entry.speaker == "user" else "Other:"
                lines.append(f"{prefix} {entry.text}")
        return "\n".join(lines)

    def to_summary_dict(self) -> dict:
        """Summary for list endpoints."""
        return {
            "id": self.id,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "title": self.title,
            "entry_count": len(self.transcript),
            "state": self.state.name,
            "is_active": self.state in (SessionState.ACTIVE, SessionState.PAUSED),
        }

    def to_detail_dict(self) -> dict:
        """Full details for single session endpoint."""
        return {
            **self.to_summary_dict(),
            "transcript": [e.to_dict() for e in self.transcript if not e.is_partial],
            "context_summary": self.context_summary,
            "metadata": self.metadata,
        }


class SessionManager:
    """
    Manages session lifecycle with state machine semantics.

    State transitions:
    CREATED -> ACTIVE (on first audio)
    ACTIVE -> PAUSED (on pause)
    PAUSED -> ACTIVE (on resume)
    ACTIVE/PAUSED -> ENDING (on end request)
    ENDING -> ENDED (after cleanup)
    * -> ERROR (on error)
    """

    def __init__(self, sessions_dir: Path, max_entries: int = 1000):
        self._sessions_dir = sessions_dir
        self._max_entries = max_entries
        self._sessions: dict[str, Session] = {}
        self._locks: dict[str, asyncio.Lock] = {}

        self._sessions_dir.mkdir(parents=True, exist_ok=True)
        logger.info(f"SessionManager initialized: dir={sessions_dir}")

    async def create_session(self, title: Optional[str] = None) -> Session:
        """Create a new session."""
        session_id = str(uuid4())
        session = Session(id=session_id, title=title)
        self._sessions[session_id] = session
        self._locks[session_id] = asyncio.Lock()

        logger.info(f"Session created: id={session_id}")
        return session

    async def get_session(self, session_id: str) -> Optional[Session]:
        """Get a session by ID, loading from disk if needed."""
        if session_id in self._sessions:
            return self._sessions[session_id]

        # Try loading from disk
        session_path = self._sessions_dir / f"{session_id}.json"
        if session_path.exists():
            session = await self._load_session(session_path)
            if session:
                self._sessions[session_id] = session
                self._locks[session_id] = asyncio.Lock()
                return session

        return None

    async def activate_session(self, session_id: str) -> bool:
        """Transition session to ACTIVE state."""
        session = await self.get_session(session_id)
        if not session:
            return False

        async with self._locks[session_id]:
            if session.state in (SessionState.CREATED, SessionState.PAUSED):
                session.state = SessionState.ACTIVE
                session.updated_at = datetime.now(timezone.utc)
                logger.info(f"Session activated: id={session_id}")
                return True
            return False

    async def pause_session(self, session_id: str) -> bool:
        """Pause an active session."""
        session = await self.get_session(session_id)
        if not session:
            return False

        async with self._locks[session_id]:
            if session.state == SessionState.ACTIVE:
                session.state = SessionState.PAUSED
                session.updated_at = datetime.now(timezone.utc)
                await self._save_session(session)
                logger.info(f"Session paused: id={session_id}")
                return True
            return False

    async def add_transcript_entry(
        self,
        session_id: str,
        text: str,
        speaker: str = "other",
        confidence: float = 1.0,
        is_partial: bool = False,
    ) -> Optional[TranscriptEntry]:
        """Add a transcript entry to a session."""
        session = await self.get_session(session_id)
        if not session:
            return None

        async with self._locks[session_id]:
            # Auto-activate on first entry
            if session.state == SessionState.CREATED:
                session.state = SessionState.ACTIVE

            if session.state not in (SessionState.ACTIVE, SessionState.PAUSED):
                return None

            # Remove previous partial if this is a final
            if not is_partial and session.transcript:
                while session.transcript and session.transcript[-1].is_partial:
                    session.transcript.pop()

            entry = TranscriptEntry(
                text=text,
                timestamp=datetime.now(timezone.utc),
                speaker=speaker,
                confidence=confidence,
                is_partial=is_partial,
            )

            # Enforce limit
            if len(session.transcript) >= self._max_entries:
                session.transcript.pop(0)

            session.add_transcript(entry)
            return entry

    async def end_session(self, session_id: str) -> Optional[Session]:
        """End a session and prepare for memory extraction."""
        session = await self.get_session(session_id)
        if not session:
            return None

        async with self._locks[session_id]:
            if session.state == SessionState.ENDED:
                return session

            session.state = SessionState.ENDING
            session.updated_at = datetime.now(timezone.utc)

            # Save to disk
            await self._save_session(session)

            session.state = SessionState.ENDED
            logger.info(f"Session ended: id={session_id}, entries={len(session.transcript)}")
            return session

    async def delete_session(self, session_id: str) -> bool:
        """Delete a session and its persisted data."""
        if session_id in self._sessions:
            del self._sessions[session_id]
        if session_id in self._locks:
            del self._locks[session_id]

        session_path = self._sessions_dir / f"{session_id}.json"
        if session_path.exists():
            session_path.unlink()
            logger.info(f"Session deleted: id={session_id}")
            return True
        return False

    async def list_sessions(self, limit: int = 50) -> list[dict]:
        """List recent sessions."""
        sessions = []

        # In-memory sessions
        for session in self._sessions.values():
            sessions.append(session.to_summary_dict())

        # Persisted sessions
        for path in self._sessions_dir.glob("*.json"):
            session_id = path.stem
            if session_id not in self._sessions:
                session = await self._load_session(path)
                if session:
                    sessions.append(session.to_summary_dict())

        # Sort by updated_at descending
        sessions.sort(key=lambda s: s["updated_at"], reverse=True)
        return sessions[:limit]

    async def _save_session(self, session: Session) -> None:
        """Persist session to disk."""
        session_path = self._sessions_dir / f"{session.id}.json"
        data = {
            "id": session.id,
            "state": session.state.name,
            "created_at": session.created_at.isoformat(),
            "updated_at": session.updated_at.isoformat(),
            "title": session.title,
            "transcript": [e.to_dict() for e in session.transcript],
            "context_summary": session.context_summary,
            "metadata": session.metadata,
        }

        await asyncio.to_thread(
            lambda: session_path.write_text(json.dumps(data, indent=2))
        )

    async def _load_session(self, path: Path) -> Optional[Session]:
        """Load session from disk."""
        try:
            data = json.loads(await asyncio.to_thread(path.read_text))
            session = Session(
                id=data["id"],
                state=SessionState[data.get("state", "ENDED")],
                created_at=datetime.fromisoformat(data["created_at"]),
                updated_at=datetime.fromisoformat(data["updated_at"]),
                title=data.get("title"),
                context_summary=data.get("context_summary", ""),
                metadata=data.get("metadata", {}),
            )

            for entry_data in data.get("transcript", []):
                entry = TranscriptEntry(
                    text=entry_data["text"],
                    timestamp=datetime.fromisoformat(entry_data["timestamp"]),
                    speaker=entry_data.get("speaker", "other"),
                    confidence=entry_data.get("confidence", 1.0),
                    is_partial=entry_data.get("is_partial", False),
                )
                session.transcript.append(entry)

            return session
        except Exception as e:
            logger.error(f"Failed to load session from {path}: {e}")
            return None


# Singleton
_manager_instance: Optional[SessionManager] = None


def get_session_manager() -> SessionManager:
    """Get or create singleton SessionManager."""
    global _manager_instance
    if _manager_instance is None:
        from app.config import get_settings


        settings = get_settings()
        _manager_instance = SessionManager(
            sessions_dir=settings.session.sessions_dir,
            max_entries=settings.session.max_transcript_entries,
        )
    return _manager_instance
