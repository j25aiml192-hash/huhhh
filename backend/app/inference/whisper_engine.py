"""
Whisper STT Engine

Production-grade speech-to-text using faster-whisper.
Optimized for RTX 4060 with streaming support.
"""

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any, Optional

import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class TranscriptionResult:
    """Result from Whisper transcription."""

    text: str
    segments: list[dict]
    language: str
    confidence: float
    duration_ms: float
    is_partial: bool = False

    def to_dict(self) -> dict:
        return {
            "text": self.text,
            "segments": self.segments,
            "language": self.language,
            "confidence": self.confidence,
            "duration_ms": self.duration_ms,
            "is_partial": self.is_partial,
        }


class WhisperEngine:
    """
    Whisper speech-to-text engine.

    Uses faster-whisper for GPU acceleration with CTranslate2.
    Designed for single-threaded access via inference queue.
    """

    def __init__(
        self,
        model_name: str = "medium.en",
        device: str = "cuda",
        compute_type: str = "float16",
        beam_size: int = 1,
        language: str = "en",
    ):
        self._model_name = model_name
        self._device = device
        self._compute_type = compute_type
        self._beam_size = beam_size
        self._language = language

        self._model: Any = None
        self._loaded = False
        self._lock = asyncio.Lock()

        # Stats
        self._total_audio_ms = 0.0
        self._total_inference_ms = 0.0
        self._total_transcriptions = 0

    async def load(self) -> bool:
        """Load the Whisper model (via HuggingFace cache)."""
        async with self._lock:
            if self._loaded:
                return True

            try:
                logger.info(f"Loading Whisper model: {self._model_name}")
                start = time.monotonic()

                from faster_whisper import WhisperModel

                # IMPORTANT:
                # Pass ONLY the model name (not a path)
                self._model = await asyncio.to_thread(
                    WhisperModel,
                    self._model_name,
                    device=self._device,
                    compute_type=self._compute_type,
                )

                elapsed = (time.monotonic() - start) * 1000
                self._loaded = True

                logger.info(f"Whisper loaded in {elapsed:.0f}ms")
                return True

            except Exception as e:
                logger.exception(f"Failed to load Whisper: {e}")
                return False

    async def unload(self) -> None:
        """Unload the model to free VRAM."""
        async with self._lock:
            if self._model is not None:
                del self._model
                self._model = None
                self._loaded = False

                try:
                    import torch
                    if torch.cuda.is_available():
                        torch.cuda.empty_cache()
                except ImportError:
                    pass

                logger.info("Whisper model unloaded")

    async def transcribe(
        self,
        audio: np.ndarray | bytes,
        prompt: str = "",
        is_partial: bool = False,
    ) -> TranscriptionResult:
        """Transcribe audio."""
        if not self._loaded:
            raise RuntimeError("Whisper model not loaded")

        if isinstance(audio, bytes):
            audio = np.frombuffer(audio, dtype=np.int16).astype(np.float32) / 32768.0

        audio_duration_ms = len(audio) / 16.0  # 16kHz

        start = time.monotonic()

        segments_list, info = await asyncio.to_thread(
            self._model.transcribe,
            audio,
            beam_size=self._beam_size,
            language=self._language,
            initial_prompt=prompt if prompt else None,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 500},
        )

        segments = []
        full_text_parts = []
        total_confidence = 0.0
        segment_count = 0

        for segment in segments_list:
            segments.append(
                {
                    "start": segment.start,
                    "end": segment.end,
                    "text": segment.text.strip(),
                }
            )
            full_text_parts.append(segment.text.strip())

            if hasattr(segment, "avg_logprob"):
                total_confidence += np.exp(segment.avg_logprob)
                segment_count += 1

        full_text = " ".join(full_text_parts)
        avg_confidence = total_confidence / segment_count if segment_count > 0 else 0.8

        inference_ms = (time.monotonic() - start) * 1000

        self._total_audio_ms += audio_duration_ms
        self._total_inference_ms += inference_ms
        self._total_transcriptions += 1

        return TranscriptionResult(
            text=full_text,
            segments=segments,
            language=info.language if hasattr(info, "language") else self._language,
            confidence=avg_confidence,
            duration_ms=inference_ms,
            is_partial=is_partial,
        )

    @property
    def is_loaded(self) -> bool:
        return self._loaded


# ------------------ Singleton ------------------

_whisper_instance: Optional[WhisperEngine] = None


def get_whisper_engine() -> WhisperEngine:
    global _whisper_instance
    if _whisper_instance is None:
        from app.config import get_settings

        settings = get_settings()
        _whisper_instance = WhisperEngine(
            model_name=settings.models.whisper_model,
            device=settings.models.whisper_device,
            compute_type=settings.models.whisper_compute_type,
            beam_size=settings.models.whisper_beam_size,
            language=settings.models.whisper_language,
        )
    return _whisper_instance


# ---- exported singleton accessor ----
# Use get_whisper_engine() function instead of module-level instance
# to avoid import-time side effects

