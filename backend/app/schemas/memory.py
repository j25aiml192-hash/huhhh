"""Memory schemas."""

from typing import List, Optional

from pydantic import BaseModel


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
