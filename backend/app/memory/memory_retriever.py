"""
Memory Retriever

Semantic search over stored memories.
Handles query embedding and result ranking.
"""

from typing import List, Optional

from app.inference.embedding_engine import embedding_engine
from app.memory.vector_store import Memory, vector_store


class MemoryRetriever:
    """Retrieves memories using semantic search."""

    def __init__(self) -> None:
        pass

    def search(
        self,
        query: str,
        n_results: int = 5,
        session_id: Optional[str] = None,
        category: Optional[str] = None,
        min_score: float = 0.3,
    ) -> List[Memory]:
        """
        Search for relevant memories.

        Args:
            query: Natural language search query
            n_results: Maximum results to return
            session_id: Optional session filter
            category: Optional category filter
            min_score: Minimum similarity score

        Returns:
            List of matching memories sorted by relevance
        """
        # Generate query embedding
        query_embedding = embedding_engine.embed_single(query)

        # Search vector store
        memories = vector_store.search(
            query_embedding=query_embedding.tolist(),
            n_results=n_results * 2,  # Get extra for filtering
            session_filter=session_id,
        )

        # Filter by category and score
        filtered = []
        for memory in memories:
            if memory.score < min_score:
                continue
            if category and memory.category != category:
                continue
            filtered.append(memory)
            if len(filtered) >= n_results:
                break

        return filtered

    def get_context(
        self,
        query: str,
        session_id: Optional[str] = None,
        max_context_length: int = 1000,
    ) -> str:
        """
        Get relevant context for a query.

        Useful for providing context to the LLM.

        Args:
            query: The query to find context for
            session_id: Optional session filter
            max_context_length: Maximum context string length

        Returns:
            Concatenated context string
        """
        memories = self.search(query, n_results=5, session_id=session_id)

        context_parts = []
        total_length = 0

        for memory in memories:
            if total_length + len(memory.text) > max_context_length:
                break
            context_parts.append(f"[{memory.category}] {memory.text}")
            total_length += len(memory.text)

        return "\n".join(context_parts)


# Global retriever instance
memory_retriever = MemoryRetriever()
