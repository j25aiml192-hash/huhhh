"""
Session Management Endpoints

CRUD operations for conversation sessions.
"""

from typing import List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.session_manager import Session, session_manager
from app.memory.memory_indexer import memory_indexer
from app.memory.vector_store import vector_store

router = APIRouter()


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
    transcript: List[dict]
    context_summary: str
    is_active: bool


@router.post("/", response_model=SessionSummary)
async def create_session():
    """Create a new conversation session."""
    session = session_manager.create()
    return SessionSummary(
        id=session.id,
        created_at=session.created_at.isoformat(),
        updated_at=session.updated_at.isoformat(),
        title=session.title,
        entry_count=len(session.transcript),
        is_active=session.is_active,
    )


@router.get("/", response_model=List[SessionSummary])
async def list_sessions(limit: int = 50):
    """List recent sessions."""
    sessions = session_manager.list_sessions(limit=limit)
    return [
        SessionSummary(
            id=s.id,
            created_at=s.created_at.isoformat(),
            updated_at=s.updated_at.isoformat(),
            title=s.title,
            entry_count=len(s.transcript),
            is_active=s.is_active,
        )
        for s in sessions
    ]


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str):
    """Get full session details."""
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    return SessionDetail(
        id=session.id,
        created_at=session.created_at.isoformat(),
        updated_at=session.updated_at.isoformat(),
        title=session.title,
        transcript=[e.to_dict() for e in session.transcript],
        context_summary=session.context_summary,
        is_active=session.is_active,
    )


@router.post("/{session_id}/end")
async def end_session(session_id: str, index_memories: bool = True):
    """
    End a session and optionally index into memory.

    Args:
        session_id: Session to end
        index_memories: Whether to index transcript into memory store
    """
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Index into memory
    indexed_count = 0
    if index_memories and session.transcript:
        indexed_count = memory_indexer.index_session(session)

    # Mark as inactive and save
    session_manager.mark_inactive(session_id)

    return {
        "status": "ended",
        "session_id": session_id,
        "memories_indexed": indexed_count,
    }


@router.delete("/{session_id}")
async def delete_session(session_id: str):
    """
    Permanently delete a session and its memories.

    This action cannot be undone.
    """
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Delete associated memories
    memories_deleted = vector_store.delete_by_session(session_id)

    # Delete session
    session_manager.delete(session_id)

    return {
        "status": "deleted",
        "session_id": session_id,
        "memories_deleted": memories_deleted,
    }
