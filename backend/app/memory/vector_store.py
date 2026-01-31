"""
Vector Store for Semantic Memory

Uses ChromaDB for persistent vector storage with semantic search.
"""

import asyncio
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional
from uuid import uuid4

logger = logging.getLogger(__name__)


@dataclass
class MemoryDocument:
    """A document stored in the vector store."""

    id: str
    text: str
    session_id: str
    timestamp: str
    category: str
    embedding: list[float] | None = None


@dataclass
class SearchResult:
    """A search result from the vector store."""

    id: str
    text: str
    session_id: str
    timestamp: str
    category: str
    score: float


class VectorStore:
    """
    ChromaDB-based vector store for memories.

    Features:
    - Persistent storage
    - Semantic search
    - Session-based filtering
    - Category tagging
    """

    def __init__(self, persist_dir: Path, collection_name: str = "memories"):
        self._persist_dir = persist_dir
        self._collection_name = collection_name
        self._client: Any = None
        self._collection: Any = None
        self._initialized = False
        self._lock = asyncio.Lock()

    async def initialize(self) -> bool:
        """Initialize the vector store."""
        async with self._lock:
            if self._initialized:
                return True

            try:
                self._persist_dir.mkdir(parents=True, exist_ok=True)

                import chromadb
                from chromadb.config import Settings

                self._client = await asyncio.to_thread(
                    chromadb.PersistentClient,
                    path=str(self._persist_dir),
                    settings=Settings(
                        anonymized_telemetry=False,
                        allow_reset=True,
                    ),
                )

                self._collection = await asyncio.to_thread(
                    self._client.get_or_create_collection,
                    name=self._collection_name,
                    metadata={"hnsw:space": "cosine"},
                )

                self._initialized = True
                count = await asyncio.to_thread(self._collection.count)
                logger.info(f"VectorStore initialized: {count} documents")
                return True

            except Exception as e:
                logger.exception(f"VectorStore initialization failed: {e}")
                return False

    async def add(self, document: MemoryDocument) -> bool:
        """Add a document to the store."""
        if not self._initialized:
            await self.initialize()

        try:
            await asyncio.to_thread(
                self._collection.add,
                ids=[document.id],
                embeddings=[document.embedding] if document.embedding else None,
                documents=[document.text],
                metadatas=[{
                    "session_id": document.session_id,
                    "timestamp": document.timestamp,
                    "category": document.category,
                }],
            )
            return True
        except Exception as e:
            logger.error(f"Failed to add document: {e}")
            return False

    async def add_batch(self, documents: list[MemoryDocument]) -> int:
        """Add multiple documents."""
        if not documents:
            return 0

        if not self._initialized:
            await self.initialize()

        try:
            await asyncio.to_thread(
                self._collection.add,
                ids=[d.id for d in documents],
                embeddings=[d.embedding for d in documents if d.embedding],
                documents=[d.text for d in documents],
                metadatas=[{
                    "session_id": d.session_id,
                    "timestamp": d.timestamp,
                    "category": d.category,
                } for d in documents],
            )
            return len(documents)
        except Exception as e:
            logger.error(f"Failed to add batch: {e}")
            return 0

    async def search(
        self,
        query_embedding: list[float],
        n_results: int = 5,
        session_id: str | None = None,
        category: str | None = None,
    ) -> list[SearchResult]:
        """
        Search for similar documents.

        Args:
            query_embedding: Query vector
            n_results: Number of results to return
            session_id: Filter by session
            category: Filter by category

        Returns:
            List of search results with scores
        """
        if not self._initialized:
            await self.initialize()

        # Build filter
        where_filter = None
        if session_id or category:
            conditions = []
            if session_id:
                conditions.append({"session_id": session_id})
            if category:
                conditions.append({"category": category})

            if len(conditions) == 1:
                where_filter = conditions[0]
            else:
                where_filter = {"$and": conditions}

        try:
            results = await asyncio.to_thread(
                self._collection.query,
                query_embeddings=[query_embedding],
                n_results=n_results,
                where=where_filter,
                include=["documents", "metadatas", "distances"],
            )

            search_results = []
            if results and results["ids"]:
                for i, doc_id in enumerate(results["ids"][0]):
                    # Convert distance to similarity score (cosine)
                    distance = results["distances"][0][i] if results["distances"] else 0
                    score = 1 - distance  # cosine distance to similarity

                    metadata = results["metadatas"][0][i] if results["metadatas"] else {}

                    search_results.append(SearchResult(
                        id=doc_id,
                        text=results["documents"][0][i] if results["documents"] else "",
                        session_id=metadata.get("session_id", ""),
                        timestamp=metadata.get("timestamp", ""),
                        category=metadata.get("category", "general"),
                        score=score,
                    ))

            return search_results

        except Exception as e:
            logger.error(f"Search failed: {e}")
            return []

    async def delete_by_session(self, session_id: str) -> int:
        """Delete all documents for a session."""
        if not self._initialized:
            await self.initialize()

        try:
            # Get IDs first
            results = await asyncio.to_thread(
                self._collection.get,
                where={"session_id": session_id},
            )

            if results and results["ids"]:
                await asyncio.to_thread(
                    self._collection.delete,
                    ids=results["ids"],
                )
                return len(results["ids"])
            return 0

        except Exception as e:
            logger.error(f"Delete failed: {e}")
            return 0

    async def delete_by_id(self, doc_id: str) -> bool:
        """Delete a single document."""
        if not self._initialized:
            await self.initialize()

        try:
            await asyncio.to_thread(
                self._collection.delete,
                ids=[doc_id],
            )
            return True
        except Exception as e:
            logger.error(f"Delete failed: {e}")
            return False

    async def count(self) -> int:
        """Get total document count."""
        if not self._initialized:
            await self.initialize()

        try:
            return await asyncio.to_thread(self._collection.count)
        except Exception:
            return 0

    async def clear(self) -> bool:
        """Clear all documents."""
        if not self._initialized:
            return True

        try:
            await asyncio.to_thread(self._client.delete_collection, self._collection_name)
            self._collection = await asyncio.to_thread(
                self._client.create_collection,
                name=self._collection_name,
                metadata={"hnsw:space": "cosine"},
            )
            return True
        except Exception as e:
            logger.error(f"Clear failed: {e}")
            return False


# Singleton
_store_instance: Optional[VectorStore] = None


def get_vector_store() -> VectorStore:
    """Get or create singleton VectorStore."""
    global _store_instance
    if _store_instance is None:
        from app.config import get_settings

        settings = get_settings()
        _store_instance = VectorStore(
            persist_dir=settings.session.memory_dir,
        )
    return _store_instance
