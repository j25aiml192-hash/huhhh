"""
Whisper Engine - Speech-to-Text

Real-time speech transcription using faster-whisper with CTranslate2.
Optimized for RTX 4060 with float16 compute type.
"""

import io
from typing import List, Optional, Tuple

import numpy as np

from app.config import settings


class TranscriptionResult:
    """Result from Whisper transcription."""

    def __init__(
        self,
        text: str,
        segments: Optional[List[dict]] = None,
        language: str = "en",
        confidence: float = 1.0,
        is_partial: bool = False,
    ) -> None:
        self.text = text
        self.segments = segments or []
        self.language = language
        self.confidence = confidence
        self.is_partial = is_partial

    def to_dict(self) -> dict:
        return {
            "text": self.text,
            "segments": self.segments,
            "language": self.language,
            "confidence": self.confidence,
            "is_partial": self.is_partial,
        }


class WhisperEngine:
    """
    Whisper-based speech-to-text engine.

    Uses faster-whisper for optimized inference on NVIDIA GPUs.
    """

    def __init__(self) -> None:
        self._model = None
        self._loaded = False

    async def load(self) -> None:
        """Load Whisper model into GPU memory."""
        if self._loaded:
            return

        try:
            from faster_whisper import WhisperModel

            model_path = str(settings.whisper_model_path)
            if not settings.whisper_model_path.exists():
                # Use model size name for auto-download
                model_path = settings.WHISPER_MODEL

            self._model = WhisperModel(
                model_path,
                device=settings.WHISPER_DEVICE,
                compute_type=settings.WHISPER_COMPUTE_TYPE,
            )
            self._loaded = True
        except ImportError:
            # Fallback for development without GPU
            self._model = None
            self._loaded = True

    async def unload(self) -> None:
        """Unload model from memory."""
        self._model = None
        self._loaded = False

    def transcribe(
        self,
        audio_data: bytes,
        initial_prompt: Optional[str] = None,
    ) -> TranscriptionResult:
        """
        Transcribe audio data.

        Args:
            audio_data: Raw audio bytes (16kHz, mono, int16)
            initial_prompt: Context hint for better accuracy

        Returns:
            TranscriptionResult with text and segments
        """
        if not self._model:
            return TranscriptionResult(text="[Model not loaded]", confidence=0.0)

        # Convert bytes to numpy array
        audio_array = self._bytes_to_array(audio_data)

        # Transcribe
        segments, info = self._model.transcribe(
            audio_array,
            beam_size=settings.WHISPER_BEAM_SIZE,
            initial_prompt=initial_prompt,
            vad_filter=True,
            vad_parameters=dict(
                min_silence_duration_ms=500,
            ),
        )

        # Collect segments
        segment_list = []
        full_text_parts = []
        avg_logprob = 0.0
        segment_count = 0

        for segment in segments:
            segment_list.append({
                "start": segment.start,
                "end": segment.end,
                "text": segment.text,
            })
            full_text_parts.append(segment.text)
            avg_logprob += segment.avg_logprob
            segment_count += 1

        # Calculate confidence from log probability
        if segment_count > 0:
            avg_logprob /= segment_count
            confidence = min(1.0, max(0.0, (avg_logprob + 1.0) / 1.0))
        else:
            confidence = 0.0

        return TranscriptionResult(
            text=" ".join(full_text_parts).strip(),
            segments=segment_list,
            language=info.language if info else "en",
            confidence=confidence,
        )

    def transcribe_stream(
        self,
        audio_chunk: bytes,
        context_hint: Optional[str] = None,
    ) -> TranscriptionResult:
        """
        Transcribe a streaming audio chunk.

        Optimized for real-time processing with smaller chunks.
        """
        return self.transcribe(audio_chunk, initial_prompt=context_hint)

    def _bytes_to_array(self, audio_data: bytes) -> np.ndarray:
        """Convert raw audio bytes to numpy array."""
        # Assume 16-bit signed int, 16kHz mono
        audio_array = np.frombuffer(audio_data, dtype=np.int16).astype(np.float32)
        # Normalize to [-1, 1]
        audio_array /= 32768.0
        return audio_array

    @property
    def is_loaded(self) -> bool:
        """Check if model is loaded."""
        return self._loaded


# Global engine instance
whisper_engine = WhisperEngine()
