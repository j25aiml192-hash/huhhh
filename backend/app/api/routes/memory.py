"""
Memory Recall Endpoints

Semantic search over stored conversation memories.
"""

from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from app.memory.memory_retriever import memory_retriever
from app.memory.vector_store import Memory, vector_store

router = APIRouter()


class MemoryResult(BaseModel):
    """Memory search result."""

    id: str
    text: str
    session_id: str
    timestamp: str
    category: str
    score: float


class SearchRequest(BaseModel):
    """Memory search request."""

    query: str
    n_results: int = 5
    session_id: Optional[str] = None
    category: Optional[str] = None
    min_score: float = 0.3


class SearchResponse(BaseModel):
    """Memory search response."""

    results: List[MemoryResult]
    query: str
    total_memories: int


@router.post("/search", response_model=SearchResponse)
async def search_memories(request: SearchRequest):
    """
    Search memories using natural language query.

    Returns semantically similar memories sorted by relevance.
    """
    memories = memory_retriever.search(
        query=request.query,
        n_results=request.n_results,
        session_id=request.session_id,
        category=request.category,
        min_score=request.min_score,
    )

    return SearchResponse(
        results=[
            MemoryResult(
                id=m.id,
                text=m.text,
                session_id=m.session_id,
                timestamp=m.timestamp.isoformat(),
                category=m.category,
                score=m.score,
            )
            for m in memories
        ],
        query=request.query,
        total_memories=vector_store.count,
    )


@router.get("/search")
async def quick_search(q: str, n: int = 5):
    """Quick memory search via query parameter."""
    memories = memory_retriever.search(query=q, n_results=n)

    return {
        "results": [m.to_dict() for m in memories],
        "query": q,
    }


@router.delete("/{memory_id}")
async def delete_memory(memory_id: str):
    """Delete a specific memory."""
    deleted = vector_store.delete_by_id(memory_id)

    if deleted:
        return {"status": "deleted", "memory_id": memory_id}
    else:
        return {"status": "not_found", "memory_id": memory_id}


@router.get("/stats")
async def memory_stats():
    """Get memory store statistics."""
    return {
        "total_memories": vector_store.count,
    }
