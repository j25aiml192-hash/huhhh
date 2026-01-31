"""
Model Loader and Lifecycle Manager

Coordinates loading/unloading of all AI models with VRAM safety.
Ensures proper ordering to prevent GPU OOM.
"""

import asyncio
import logging
import time
from enum import Enum, auto
from typing import Optional

logger = logging.getLogger(__name__)


class ModelState(Enum):
    """Model loading states."""

    UNLOADED = auto()
    LOADING = auto()
    LOADED = auto()
    ERROR = auto()


class ModelLoader:
    """
    Manages the lifecycle of all AI models.

    Loading order (VRAM considerations):
    1. Embeddings (CPU) - No VRAM impact
    2. Whisper (GPU) - ~1.5GB VRAM
    3. LLM (GPU) - ~2.5GB VRAM

    Total: ~4GB VRAM, leaving ~4GB headroom on RTX 4060.
    """

    def __init__(self):
        self._whisper_state = ModelState.UNLOADED
        self._llm_state = ModelState.UNLOADED
        self._embedding_state = ModelState.UNLOADED

        self._lock = asyncio.Lock()
        self._load_start_time: Optional[float] = None
        self._load_duration_ms: float = 0.0

    async def load_all(self, warmup: bool = True) -> bool:
        """
        Load all models in correct order.

        Args:
            warmup: Whether to run warmup inference

        Returns:
            True if all models loaded successfully
        """
        async with self._lock:
            self._load_start_time = time.monotonic()
            success = True

            # 1. Embeddings (CPU) - load first, no VRAM impact
            logger.info("Loading embeddings...")
            self._embedding_state = ModelState.LOADING
            try:
                from app.inference.embedding_engine import get_embedding_engine

                engine = get_embedding_engine()
                if await engine.load():
                    self._embedding_state = ModelState.LOADED
                    if warmup:
                        await engine.embed_single("warmup")
                else:
                    self._embedding_state = ModelState.ERROR
                    success = False
            except Exception as e:
                logger.exception(f"Embedding load failed: {e}")
                self._embedding_state = ModelState.ERROR
                success = False

            # 2. Whisper (GPU) - primary model
            logger.info("Loading Whisper...")
            self._whisper_state = ModelState.LOADING
            try:
                from app.inference.whisper_engine import get_whisper_engine

                engine = get_whisper_engine()
                if await engine.load():
                    self._whisper_state = ModelState.LOADED
                    # Warmup with short audio
                    if warmup:
                        import numpy as np

                        dummy_audio = np.zeros(16000, dtype=np.float32)  # 1s silence
                        await engine.transcribe(dummy_audio)
                else:
                    self._whisper_state = ModelState.ERROR
                    # Whisper is critical - don't continue if it fails
                    success = False
            except Exception as e:
                logger.exception(f"Whisper load failed: {e}")
                self._whisper_state = ModelState.ERROR
                success = False

            # 3. LLM (GPU) - optional, falls back gracefully
            logger.info("Loading LLM...")
            self._llm_state = ModelState.LOADING
            try:
                from app.inference.llm_engine import get_llm_engine

                engine = get_llm_engine()
                if await engine.load():
                    self._llm_state = ModelState.LOADED
                    if warmup:
                        await engine.generate_suggestions("Hello", n_suggestions=1)
                else:
                    # LLM is optional - fallback available
                    self._llm_state = ModelState.ERROR
                    logger.warning("LLM not available, using fallback suggestions")
            except Exception as e:
                logger.exception(f"LLM load failed: {e}")
                self._llm_state = ModelState.ERROR

            self._load_duration_ms = (time.monotonic() - self._load_start_time) * 1000
            logger.info(
                f"Model loading complete in {self._load_duration_ms:.0f}ms: "
                f"whisper={self._whisper_state.name}, "
                f"llm={self._llm_state.name}, "
                f"embeddings={self._embedding_state.name}"
            )

            return success

    async def unload_all(self) -> None:
        """Unload all models in reverse order (GPU models first)."""
        async with self._lock:
            logger.info("Unloading all models...")

            # Unload GPU models first
            try:
                from app.inference.llm_engine import get_llm_engine

                await get_llm_engine().unload()
                self._llm_state = ModelState.UNLOADED
            except Exception as e:
                logger.error(f"LLM unload error: {e}")

            try:
                from app.inference.whisper_engine import get_whisper_engine

                await get_whisper_engine().unload()
                self._whisper_state = ModelState.UNLOADED
            except Exception as e:
                logger.error(f"Whisper unload error: {e}")

            try:
                from app.inference.embedding_engine import get_embedding_engine

                await get_embedding_engine().unload()
                self._embedding_state = ModelState.UNLOADED
            except Exception as e:
                logger.error(f"Embedding unload error: {e}")

            logger.info("All models unloaded")

    @property
    def is_ready(self) -> bool:
        """Check if critical models are ready."""
        return (
            self._whisper_state == ModelState.LOADED
            and self._embedding_state == ModelState.LOADED
        )

    @property
    def status(self) -> dict:
        """Get model status for health checks."""
        return {
            "whisper": self._whisper_state.name.lower(),
            "llm": self._llm_state.name.lower(),
            "embeddings": self._embedding_state.name.lower(),
            "all_loaded": self.is_ready,
            "load_duration_ms": self._load_duration_ms,
        }


# Singleton
_loader_instance: Optional[ModelLoader] = None


def get_model_loader() -> ModelLoader:
    """Get or create singleton ModelLoader."""
    global _loader_instance
    if _loader_instance is None:
        _loader_instance = ModelLoader()
    return _loader_instance
