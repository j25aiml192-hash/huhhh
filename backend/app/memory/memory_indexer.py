"""
Memory Indexer

Extracts and indexes memories from conversation sessions.
Handles chunking, categorization, and embedding generation.
"""

import asyncio
import logging
import re
from datetime import datetime
from typing import Optional
from uuid import uuid4

from app.core.session_manager import Session
from app.core.inference_queue import Priority, get_inference_queue
from app.memory.vector_store import MemoryDocument, get_vector_store

logger = logging.getLogger(__name__)


class MemoryIndexer:
    """
    Indexes conversation sessions into searchable memories.

    Process:
    1. Extract meaningful chunks from transcript
    2. Categorize each chunk (decision, name, important, general)
    3. Generate embeddings
    4. Store in vector store
    """

    def __init__(self, chunk_size: int = 512, overlap: int = 64):
        self._chunk_size = chunk_size
        self._overlap = overlap

    async def index_session(self, session: Session) -> int:
        """
        Index a session into memories.

        Args:
            session: Session to index

        Returns:
            Number of memories created
        """
        if not session.transcript:
            return 0

        # Extract chunks
        chunks = self._extract_chunks(session)
        if not chunks:
            return 0

        # Categorize chunks
        categorized = [self._categorize(chunk) for chunk in chunks]

        # Generate embeddings
        try:
            queue = get_inference_queue()
            result = await queue.submit(
                task_type="embed",
                priority=Priority.EMBEDDING,
                payload={"texts": [c["text"] for c in categorized]},
            )
            embeddings = result.embeddings
        except Exception as e:
            logger.error(f"Embedding generation failed: {e}")
            return 0

        # Create documents
        documents = []
        for i, chunk in enumerate(categorized):
            doc = MemoryDocument(
                id=str(uuid4()),
                text=chunk["text"],
                session_id=session.id,
                timestamp=chunk["timestamp"],
                category=chunk["category"],
                embedding=embeddings[i] if i < len(embeddings) else None,
            )
            documents.append(doc)

        # Store in vector store
        store = get_vector_store()
        await store.initialize()
        count = await store.add_batch(documents)

        logger.info(f"Indexed session {session.id}: {count} memories")
        return count

    def _extract_chunks(self, session: Session) -> list[dict]:
        """Extract text chunks from transcript."""
        # Combine transcript into single text
        lines = []
        for entry in session.transcript:
            if not entry.is_partial:
                prefix = "User:" if entry.speaker == "user" else "Other:"
                lines.append({
                    "text": f"{prefix} {entry.text}",
                    "timestamp": entry.timestamp.isoformat(),
                })

        if not lines:
            return []

        # Simple chunking by line groups
        chunks = []
        current_chunk = []
        current_len = 0

        for line in lines:
            line_len = len(line["text"])

            if current_len + line_len > self._chunk_size and current_chunk:
                # Save current chunk
                chunk_text = "\n".join(c["text"] for c in current_chunk)
                chunks.append({
                    "text": chunk_text,
                    "timestamp": current_chunk[0]["timestamp"],
                })

                # Start new chunk with overlap
                overlap_count = max(1, len(current_chunk) // 4)
                current_chunk = current_chunk[-overlap_count:]
                current_len = sum(len(c["text"]) for c in current_chunk)

            current_chunk.append(line)
            current_len += line_len

        # Final chunk
        if current_chunk:
            chunk_text = "\n".join(c["text"] for c in current_chunk)
            chunks.append({
                "text": chunk_text,
                "timestamp": current_chunk[0]["timestamp"],
            })

        return chunks

    def _categorize(self, chunk: dict) -> dict:
        """Categorize a chunk based on content."""
        text = chunk["text"].lower()
        category = "general"

        # Decision patterns
        decision_patterns = [
            r"\bwe decided\b",
            r"\blet's\b",
            r"\bwe'll\b",
            r"\bwe should\b",
            r"\bdecided to\b",
            r"\bagreed\b",
        ]
        if any(re.search(p, text) for p in decision_patterns):
            category = "decision"

        # Name patterns (capitalized words after "is", "am", "called")
        elif re.search(r"\b(name is|i'm|called)\s+[A-Z][a-z]+", chunk["text"]):
            category = "name"

        # Important markers
        elif any(marker in text for marker in ["important", "remember", "don't forget", "key point"]):
            category = "important"

        return {
            **chunk,
            "category": category,
        }


# Singleton
_indexer_instance: Optional[MemoryIndexer] = None


def get_memory_indexer() -> MemoryIndexer:
    """Get or create singleton MemoryIndexer."""
    global _indexer_instance
    if _indexer_instance is None:
        from app.config import get_settings

        settings = get_settings()
        _indexer_instance = MemoryIndexer(
            chunk_size=settings.session.memory_chunk_size,
            overlap=settings.session.memory_overlap,
        )
    return _indexer_instance


async def index_session_async(session: Session) -> int:
    """Async helper for background indexing."""
    indexer = get_memory_indexer()
    return await indexer.index_session(session)
