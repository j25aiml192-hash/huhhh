"""
Memory Retriever

Semantic search over stored memories.
"""

import asyncio
import logging
from dataclasses import dataclass
from typing import Optional

from app.core.inference_queue import Priority, get_inference_queue
from app.memory.vector_store import SearchResult, get_vector_store

logger = logging.getLogger(__name__)


@dataclass
class MemorySearchResult:
    """Search result with formatted output."""

    id: str
    text: str
    session_id: str
    timestamp: str
    category: str
    score: float

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "text": self.text,
            "session_id": self.session_id,
            "timestamp": self.timestamp,
            "category": self.category,
            "score": round(self.score, 3),
        }


class MemoryRetriever:
    """
    Retrieves relevant memories via semantic search.

    Features:
    - Natural language queries
    - Session filtering
    - Category filtering
    - Score thresholding
    """

    def __init__(self, min_score: float = 0.3):
        self._min_score = min_score

    async def search(
        self,
        query: str,
        n_results: int = 5,
        session_id: str | None = None,
        category: str | None = None,
    ) -> list[MemorySearchResult]:
        """
        Search memories by natural language query.

        Args:
            query: Natural language query
            n_results: Max results to return
            session_id: Filter to specific session
            category: Filter by category

        Returns:
            List of matching memories
        """
        if not query.strip():
            return []

        # Generate query embedding
        try:
            queue = get_inference_queue()
            result = await queue.submit(
                task_type="embed",
                priority=Priority.MEMORY,
                payload={"texts": [query]},
            )
            query_embedding = result.embeddings[0] if result.embeddings else None
        except Exception as e:
            logger.error(f"Query embedding failed: {e}")
            return []

        if not query_embedding:
            return []

        # Search vector store
        store = get_vector_store()
        await store.initialize()

        results = await store.search(
            query_embedding=query_embedding,
            n_results=n_results,
            session_id=session_id,
            category=category,
        )

        # Filter by score and convert
        return [
            MemorySearchResult(
                id=r.id,
                text=r.text,
                session_id=r.session_id,
                timestamp=r.timestamp,
                category=r.category,
                score=r.score,
            )
            for r in results
            if r.score >= self._min_score
        ]

    async def get_context(
        self,
        query: str,
        max_length: int = 1000,
    ) -> str:
        """
        Get relevant context for LLM prompts.

        Args:
            query: Query to find relevant memories
            max_length: Max context length

        Returns:
            Formatted context string
        """
        results = await self.search(query, n_results=5)

        if not results:
            return ""

        context_parts = []
        current_length = 0

        for result in results:
            part = f"[{result.category}] {result.text}"
            if current_length + len(part) > max_length:
                break
            context_parts.append(part)
            current_length += len(part)

        return "\n".join(context_parts)


# Singleton
_retriever_instance: Optional[MemoryRetriever] = None


def get_memory_retriever() -> MemoryRetriever:
    """Get or create singleton MemoryRetriever."""
    global _retriever_instance
    if _retriever_instance is None:
        _retriever_instance = MemoryRetriever()
    return _retriever_instance
