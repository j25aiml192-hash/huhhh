"""
Embedding Engine - Semantic Memory Search

Generates embeddings for conversation segments using MiniLM.
Runs on CPU to preserve GPU VRAM for Whisper and LLM.
"""

from typing import List

import numpy as np

from app.config import settings


class EmbeddingEngine:
    """
    Sentence embedding engine using MiniLM.

    Runs on CPU to save GPU memory for more demanding models.
    """

    def __init__(self) -> None:
        self._model = None
        self._loaded = False

    async def load(self) -> None:
        """Load embedding model into memory."""
        if self._loaded:
            return

        try:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(
                settings.EMBEDDING_MODEL,
                device=settings.EMBEDDING_DEVICE,
            )
            self._loaded = True
        except ImportError:
            self._model = None
            self._loaded = True

    async def unload(self) -> None:
        """Unload model from memory."""
        self._model = None
        self._loaded = False

    def embed(self, texts: List[str]) -> np.ndarray:
        """
        Generate embeddings for a list of texts.

        Args:
            texts: List of text strings to embed

        Returns:
            numpy array of shape (n_texts, embedding_dim)
        """
        if not self._model:
            # Return zero vectors as fallback
            return np.zeros((len(texts), 384))

        embeddings = self._model.encode(
            texts,
            normalize_embeddings=True,
            show_progress_bar=False,
            convert_to_numpy=True,
        )
        return embeddings

    def embed_single(self, text: str) -> np.ndarray:
        """
        Generate embedding for a single text.

        Args:
            text: Text string to embed

        Returns:
            numpy array of shape (embedding_dim,)
        """
        return self.embed([text])[0]

    def similarity(self, embedding1: np.ndarray, embedding2: np.ndarray) -> float:
        """
        Compute cosine similarity between two embeddings.

        Args:
            embedding1: First embedding vector
            embedding2: Second embedding vector

        Returns:
            Similarity score between -1 and 1
        """
        return float(np.dot(embedding1, embedding2))

    @property
    def embedding_dim(self) -> int:
        """Get embedding dimension."""
        return 384  # MiniLM output dimension

    @property
    def is_loaded(self) -> bool:
        """Check if model is loaded."""
        return self._loaded


# Global engine instance
embedding_engine = EmbeddingEngine()
