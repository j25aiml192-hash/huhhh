"""
Memory API Endpoints

Search and manage stored memories.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from app.memory.memory_retriever import get_memory_retriever
from app.memory.vector_store import get_vector_store

router = APIRouter()


class MemorySearchRequest(BaseModel):
    """Memory search request."""

    query: str = Field(..., min_length=1, max_length=500)
    n_results: int = Field(default=5, ge=1, le=20)
    session_id: Optional[str] = None
    category: Optional[str] = None


class MemoryResult(BaseModel):
    """A single memory result."""

    id: str
    text: str
    session_id: str
    timestamp: str
    category: str
    score: float


class MemorySearchResponse(BaseModel):
    """Search response."""

    results: list[MemoryResult]
    query: str
    total_memories: int


@router.post("/search", response_model=MemorySearchResponse)
async def search_memories(request: MemorySearchRequest):
    """
    Search memories using natural language.

    Performs semantic search over stored conversations.
    """
    retriever = get_memory_retriever()
    results = await retriever.search(
        query=request.query,
        n_results=request.n_results,
        session_id=request.session_id,
        category=request.category,
    )

    store = get_vector_store()
    total = await store.count()

    return MemorySearchResponse(
        results=[MemoryResult(**r.to_dict()) for r in results],
        query=request.query,
        total_memories=total,
    )


@router.get("/search")
async def search_memories_get(
    q: str,
    n_results: int = 5,
    session_id: Optional[str] = None,
):
    """GET endpoint for memory search."""
    retriever = get_memory_retriever()
    results = await retriever.search(
        query=q,
        n_results=n_results,
        session_id=session_id,
    )

    store = get_vector_store()
    total = await store.count()

    return {
        "results": [r.to_dict() for r in results],
        "query": q,
        "total_memories": total,
    }


@router.get("/stats")
async def memory_stats():
    """Get memory store statistics."""
    store = get_vector_store()
    await store.initialize()
    total = await store.count()

    return {
        "total_memories": total,
        "status": "ready",
    }


@router.delete("/{memory_id}")
async def delete_memory(memory_id: str):
    """Delete a specific memory."""
    store = get_vector_store()
    await store.initialize()
    deleted = await store.delete_by_id(memory_id)

    if not deleted:
        raise HTTPException(status_code=404, detail="Memory not found")

    return {"status": "deleted", "memory_id": memory_id}


@router.delete("/session/{session_id}")
async def delete_session_memories(session_id: str):
    """Delete all memories for a session."""
    store = get_vector_store()
    await store.initialize()
    count = await store.delete_by_session(session_id)

    return {"status": "deleted", "session_id": session_id, "count": count}


@router.post("/clear")
async def clear_all_memories():
    """
    Clear all memories.

    WARNING: This is permanent and cannot be undone.
    """
    store = get_vector_store()
    await store.clear()

    return {"status": "cleared"}
