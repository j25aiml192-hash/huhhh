"""
Vector Store - Persistent Memory Storage

ChromaDB-based vector storage for conversation memories.
Supports semantic search over stored conversation segments.
"""

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from app.config import settings


@dataclass
class Memory:
    """A stored memory with embedding and metadata."""

    id: str
    text: str
    session_id: str
    timestamp: datetime
    category: str = "general"  # "decision", "name", "important", "general"
    score: float = 0.0  # Similarity score from search

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "text": self.text,
            "session_id": self.session_id,
            "timestamp": self.timestamp.isoformat(),
            "category": self.category,
            "score": self.score,
        }


class VectorStore:
    """
    ChromaDB-based vector store for memories.

    Stores conversation segments with embeddings for semantic search.
    """

    def __init__(self, persist_dir: Optional[Path] = None) -> None:
        self._persist_dir = persist_dir or settings.data_path / "memory"
        self._persist_dir.mkdir(parents=True, exist_ok=True)
        self._client = None
        self._collection = None
        self._initialized = False

    def _ensure_initialized(self) -> None:
        """Initialize ChromaDB on first use."""
        if self._initialized:
            return

        try:
            import chromadb
            from chromadb.config import Settings as ChromaSettings

            self._client = chromadb.Client(
                ChromaSettings(
                    chroma_db_impl="duckdb+parquet",
                    persist_directory=str(self._persist_dir),
                    anonymized_telemetry=False,
                )
            )
            self._collection = self._client.get_or_create_collection(
                name="memories",
                metadata={"hnsw:space": "cosine"},
            )
            self._initialized = True
        except ImportError:
            # Fallback to in-memory storage
            self._memories: List[dict] = []
            self._initialized = True

    def add(
        self,
        id: str,
        text: str,
        embedding: List[float],
        session_id: str,
        category: str = "general",
    ) -> None:
        """
        Add a memory to the store.

        Args:
            id: Unique ID for the memory
            text: Text content
            embedding: Vector embedding
            session_id: Associated session ID
            category: Memory category
        """
        self._ensure_initialized()

        metadata = {
            "text": text,
            "session_id": session_id,
            "category": category,
            "timestamp": datetime.now().isoformat(),
        }

        if self._collection:
            self._collection.add(
                ids=[id],
                embeddings=[embedding],
                metadatas=[metadata],
            )
        else:
            # Fallback
            self._memories.append({
                "id": id,
                "embedding": embedding,
                **metadata,
            })

    def search(
        self,
        query_embedding: List[float],
        n_results: int = 5,
        session_filter: Optional[str] = None,
    ) -> List[Memory]:
        """
        Search for similar memories.

        Args:
            query_embedding: Query vector
            n_results: Number of results to return
            session_filter: Optional session ID to filter by

        Returns:
            List of matching memories with similarity scores
        """
        self._ensure_initialized()

        if self._collection:
            where = {"session_id": session_filter} if session_filter else None

            results = self._collection.query(
                query_embeddings=[query_embedding],
                n_results=n_results,
                where=where,
            )

            memories = []
            for i, id in enumerate(results["ids"][0]):
                meta = results["metadatas"][0][i]
                distance = results["distances"][0][i] if results["distances"] else 0
                memories.append(
                    Memory(
                        id=id,
                        text=meta["text"],
                        session_id=meta["session_id"],
                        timestamp=datetime.fromisoformat(meta["timestamp"]),
                        category=meta.get("category", "general"),
                        score=1 - distance,  # Convert distance to similarity
                    )
                )
            return memories
        else:
            # Simple fallback search
            return []

    def delete_by_session(self, session_id: str) -> int:
        """
        Delete all memories for a session.

        Args:
            session_id: Session ID to delete

        Returns:
            Number of memories deleted
        """
        self._ensure_initialized()

        if self._collection:
            # Get all IDs for this session
            results = self._collection.get(
                where={"session_id": session_id},
            )
            if results["ids"]:
                self._collection.delete(ids=results["ids"])
                return len(results["ids"])
        return 0

    def delete_by_id(self, memory_id: str) -> bool:
        """Delete a specific memory."""
        self._ensure_initialized()

        if self._collection:
            try:
                self._collection.delete(ids=[memory_id])
                return True
            except Exception:
                return False
        return False

    def persist(self) -> None:
        """Persist changes to disk."""
        if self._client and hasattr(self._client, "persist"):
            self._client.persist()

    @property
    def count(self) -> int:
        """Get total number of memories."""
        self._ensure_initialized()
        if self._collection:
            return self._collection.count()
        return len(self._memories) if hasattr(self, "_memories") else 0


# Global vector store instance
vector_store = VectorStore()
