"""
Session Management Endpoints

CRUD operations for conversation sessions.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from app.core.session_manager import get_session_manager, SessionState

router = APIRouter()


class SessionCreate(BaseModel):
    """Session creation request."""

    title: Optional[str] = Field(default=None, max_length=200)


class SessionSummary(BaseModel):
    """Session summary for list endpoints."""

    id: str
    created_at: str
    updated_at: str
    title: Optional[str]
    entry_count: int
    state: str
    is_active: bool


class SessionDetail(BaseModel):
    """Full session details."""

    id: str
    created_at: str
    updated_at: str
    title: Optional[str]
    entry_count: int
    state: str
    is_active: bool
    transcript: list[dict]
    context_summary: str


@router.post("/", response_model=SessionSummary)
async def create_session(request: SessionCreate):
    """Create a new session."""
    session_manager = get_session_manager()
    session = await session_manager.create_session(title=request.title)
    return session.to_summary_dict()


@router.get("/", response_model=list[SessionSummary])
async def list_sessions(limit: int = 50):
    """List recent sessions."""
    session_manager = get_session_manager()
    sessions = await session_manager.list_sessions(limit=limit)
    return sessions


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str):
    """Get session details with transcript."""
    session_manager = get_session_manager()
    session = await session_manager.get_session(session_id)

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    return session.to_detail_dict()


@router.post("/{session_id}/end")
async def end_session(session_id: str):
    """
    End a session.

    This will:
    1. Finalize transcript
    2. Persist to disk
    3. Mark for memory indexing
    """
    session_manager = get_session_manager()
    session = await session_manager.end_session(session_id)

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Trigger memory indexing (async, don't wait)
    from app.memory.memory_indexer import index_session_async

    await index_session_async(session)

    return {
        "status": "ended",
        "session_id": session.id,
        "entry_count": len(session.transcript),
    }


@router.delete("/{session_id}")
async def delete_session(session_id: str):
    """
    Delete a session and its data.

    This is permanent and cannot be undone.
    """
    session_manager = get_session_manager()
    deleted = await session_manager.delete_session(session_id)

    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found")

    # Also delete from memory store
    from app.memory.vector_store import get_vector_store

    vector_store = get_vector_store()
    await vector_store.delete_by_session(session_id)

    return {"status": "deleted", "session_id": session_id}


@router.post("/{session_id}/pause")
async def pause_session(session_id: str):
    """Pause an active session."""
    session_manager = get_session_manager()
    paused = await session_manager.pause_session(session_id)

    if not paused:
        raise HTTPException(status_code=400, detail="Cannot pause session")

    return {"status": "paused", "session_id": session_id}


@router.post("/{session_id}/resume")
async def resume_session(session_id: str):
    """Resume a paused session."""
    session_manager = get_session_manager()
    resumed = await session_manager.activate_session(session_id)

    if not resumed:
        raise HTTPException(status_code=400, detail="Cannot resume session")

    return {"status": "active", "session_id": session_id}
