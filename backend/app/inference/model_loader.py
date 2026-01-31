"""
Model Loader

Unified model loading lifecycle management.
Handles loading order, VRAM tracking, and graceful unloading.
"""

from app.config import settings
from app.inference.embedding_engine import embedding_engine
from app.inference.llm_engine import llm_engine
from app.inference.whisper_engine import whisper_engine


class ModelLoader:
    """
    Manages the lifecycle of all inference models.

    Load order: Whisper (STT) → LLM → Embeddings
    This ensures core functionality (STT) is available first.
    """

    def __init__(self) -> None:
        self._loaded = False

    async def load_all(self) -> None:
        """
        Load all models in the correct order.

        Order matters for VRAM management:
        1. Whisper (~3GB) - Core functionality
        2. LLM (~2.5GB) - Suggestions
        3. Embeddings (CPU) - Memory search
        """
        if self._loaded:
            return

        # Load Whisper first (core STT)
        await whisper_engine.load()

        # Load LLM for suggestions
        await llm_engine.load()

        # Load embeddings (runs on CPU, safe to load last)
        await embedding_engine.load()

        self._loaded = True

    async def unload_all(self) -> None:
        """Unload all models and free memory."""
        # Unload in reverse order
        await embedding_engine.unload()
        await llm_engine.unload()
        await whisper_engine.unload()

        self._loaded = False

    @property
    def status(self) -> dict:
        """Get loading status of all models."""
        return {
            "whisper": whisper_engine.is_loaded,
            "llm": llm_engine.is_loaded,
            "embeddings": embedding_engine.is_loaded,
            "all_loaded": self._loaded,
        }


# Global loader instance
model_loader = ModelLoader()
