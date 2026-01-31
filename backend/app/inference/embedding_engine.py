"""
Embedding Engine for Memory Search

Uses sentence-transformers on CPU to preserve VRAM for Whisper/LLM.
Provides semantic embeddings for memory indexing and retrieval.
"""

import asyncio
import logging
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class EmbeddingResult:
    """Result from embedding generation."""

    embeddings: list[list[float]]
    texts: list[str]
    model: str
    generation_ms: float


class EmbeddingEngine:
    """
    Embedding engine using sentence-transformers.

    Runs on CPU to preserve GPU VRAM for Whisper and LLM.
    Thread-safe for concurrent access.
    """

    def __init__(
        self,
        model_name: str = "all-MiniLM-L6-v2",
        device: str = "cpu",
        models_dir: Optional[Path] = None,
        batch_size: int = 32,
    ):
        self._model_name = model_name
        self._device = device
        self._models_dir = models_dir
        self._batch_size = batch_size

        self._model: Any = None
        self._loaded = False
        self._lock = asyncio.Lock()

        # Stats
        self._total_embeddings = 0
        self._total_texts = 0
        self._total_generation_ms = 0.0

    async def load(self) -> bool:
        """Load the embedding model."""
        async with self._lock:
            if self._loaded:
                return True

            try:
                logger.info(f"Loading embedding model: {self._model_name}")
                start = time.monotonic()

                from sentence_transformers import SentenceTransformer

                # Try local path first, then download
                if self._models_dir:
                    local_path = self._models_dir / self._model_name
                    if local_path.exists():
                        self._model = await asyncio.to_thread(
                            SentenceTransformer,
                            str(local_path),
                            device=self._device,
                        )
                    else:
                        self._model = await asyncio.to_thread(
                            SentenceTransformer,
                            self._model_name,
                            device=self._device,
                        )
                else:
                    self._model = await asyncio.to_thread(
                        SentenceTransformer,
                        self._model_name,
                        device=self._device,
                    )

                elapsed = (time.monotonic() - start) * 1000
                self._loaded = True
                logger.info(f"Embedding model loaded in {elapsed:.0f}ms")
                return True

            except Exception as e:
                logger.exception(f"Failed to load embedding model: {e}")
                return False

    async def unload(self) -> None:
        """Unload the model."""
        async with self._lock:
            if self._model is not None:
                del self._model
                self._model = None
                self._loaded = False
                logger.info("Embedding model unloaded")

    async def embed(self, texts: list[str]) -> EmbeddingResult:
        """
        Generate embeddings for texts.

        Args:
            texts: List of texts to embed

        Returns:
            EmbeddingResult with embeddings
        """
        if not self._loaded:
            raise RuntimeError("Embedding model not loaded")

        if not texts:
            return EmbeddingResult(
                embeddings=[],
                texts=[],
                model=self._model_name,
                generation_ms=0.0,
            )

        start = time.monotonic()

        # Generate embeddings in batches
        all_embeddings = []
        for i in range(0, len(texts), self._batch_size):
            batch = texts[i : i + self._batch_size]
            batch_embeddings = await asyncio.to_thread(
                self._model.encode,
                batch,
                convert_to_numpy=True,
                normalize_embeddings=True,
            )
            all_embeddings.extend(batch_embeddings.tolist())

        generation_ms = (time.monotonic() - start) * 1000

        # Update stats
        self._total_embeddings += 1
        self._total_texts += len(texts)
        self._total_generation_ms += generation_ms

        logger.debug(f"Embedded {len(texts)} texts in {generation_ms:.0f}ms")

        return EmbeddingResult(
            embeddings=all_embeddings,
            texts=texts,
            model=self._model_name,
            generation_ms=generation_ms,
        )

    async def embed_single(self, text: str) -> list[float]:
        """Embed a single text."""
        result = await self.embed([text])
        return result.embeddings[0] if result.embeddings else []

    @property
    def dimension(self) -> int:
        """Embedding dimension."""
        if self._model is not None:
            return self._model.get_sentence_embedding_dimension()
        return 384  # Default for MiniLM

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def stats(self) -> dict:
        """Engine statistics."""
        return {
            "loaded": self._loaded,
            "model": self._model_name,
            "device": self._device,
            "dimension": self.dimension if self._loaded else None,
            "total_embeddings": self._total_embeddings,
            "total_texts": self._total_texts,
            "total_generation_ms": self._total_generation_ms,
        }


# Singleton
_embedding_instance: Optional[EmbeddingEngine] = None


def get_embedding_engine() -> EmbeddingEngine:
    """Get or create singleton EmbeddingEngine."""
    global _embedding_instance
    if _embedding_instance is None:
        from app.config import get_settings

        settings = get_settings()
        _embedding_instance = EmbeddingEngine(
            model_name=settings.models.embedding_model,
            device=settings.models.embedding_device,
            models_dir=settings.models.models_dir,
            batch_size=settings.models.embedding_batch_size,
        )
    return _embedding_instance
