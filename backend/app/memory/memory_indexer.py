"""
Memory Indexer

Indexes conversation segments into the vector store.
Handles chunking, categorization, and embedding generation.
"""

import uuid
from typing import List

from app.core.session_manager import Session, TranscriptEntry
from app.inference.embedding_engine import embedding_engine
from app.memory.vector_store import vector_store


# Keywords for categorization
DECISION_KEYWORDS = ["decided", "agreed", "will", "going to", "plan to", "let's"]
NAME_KEYWORDS = ["my name is", "i'm called", "call me", "this is"]
IMPORTANT_KEYWORDS = ["important", "remember", "don't forget", "key point", "note that"]


class MemoryIndexer:
    """Indexes conversation segments into semantic memory."""

    def __init__(self) -> None:
        pass

    def index_session(self, session: Session) -> int:
        """
        Index all transcript entries from a session.

        Args:
            session: Session to index

        Returns:
            Number of memories indexed
        """
        if not session.transcript:
            return 0

        # Chunk transcript into meaningful segments
        chunks = self._chunk_transcript(session.transcript)

        # Generate embeddings
        texts = [chunk["text"] for chunk in chunks]
        if not texts:
            return 0

        embeddings = embedding_engine.embed(texts)

        # Add to vector store
        for i, chunk in enumerate(chunks):
            memory_id = str(uuid.uuid4())
            vector_store.add(
                id=memory_id,
                text=chunk["text"],
                embedding=embeddings[i].tolist(),
                session_id=session.id,
                category=chunk["category"],
            )

        return len(chunks)

    def index_entry(self, session_id: str, entry: TranscriptEntry) -> str:
        """
        Index a single transcript entry.

        Args:
            session_id: Session ID
            entry: Transcript entry to index

        Returns:
            Memory ID
        """
        # Generate embedding
        embedding = embedding_engine.embed_single(entry.text)

        # Categorize
        category = self._categorize_text(entry.text)

        # Add to store
        memory_id = str(uuid.uuid4())
        vector_store.add(
            id=memory_id,
            text=entry.text,
            embedding=embedding.tolist(),
            session_id=session_id,
            category=category,
        )

        return memory_id

    def _chunk_transcript(
        self,
        entries: List[TranscriptEntry],
        min_length: int = 20,
        max_length: int = 500,
    ) -> List[dict]:
        """
        Chunk transcript into indexable segments.

        Groups short entries together, splits long ones.
        """
        chunks = []
        current_chunk = []
        current_length = 0

        for entry in entries:
            text = entry.text.strip()
            if not text:
                continue

            if current_length + len(text) > max_length and current_chunk:
                # Save current chunk
                chunk_text = " ".join(current_chunk)
                if len(chunk_text) >= min_length:
                    chunks.append({
                        "text": chunk_text,
                        "category": self._categorize_text(chunk_text),
                    })
                current_chunk = [text]
                current_length = len(text)
            else:
                current_chunk.append(text)
                current_length += len(text)

        # Don't forget last chunk
        if current_chunk:
            chunk_text = " ".join(current_chunk)
            if len(chunk_text) >= min_length:
                chunks.append({
                    "text": chunk_text,
                    "category": self._categorize_text(chunk_text),
                })

        return chunks

    def _categorize_text(self, text: str) -> str:
        """Categorize text based on content."""
        text_lower = text.lower()

        if any(kw in text_lower for kw in DECISION_KEYWORDS):
            return "decision"
        elif any(kw in text_lower for kw in NAME_KEYWORDS):
            return "name"
        elif any(kw in text_lower for kw in IMPORTANT_KEYWORDS):
            return "important"
        else:
            return "general"


# Global indexer instance
memory_indexer = MemoryIndexer()
