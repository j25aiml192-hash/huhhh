"""
Streaming Audio Pipeline

Handles audio ingestion, buffering, and VAD for real-time transcription.
Designed for 16kHz mono int16 input from phone microphone.
"""

import asyncio
import logging
import struct
from collections import deque
from dataclasses import dataclass, field
from typing import AsyncIterator, Callable, Optional
import io

logger = logging.getLogger(__name__)


@dataclass
class AudioChunk:
    """A chunk of audio data with metadata."""

    data: bytes
    timestamp_ms: float
    is_speech: bool = True


@dataclass
class AudioFrame:
    """A complete audio frame ready for transcription."""

    data: bytes
    duration_ms: float
    sample_rate: int = 16000
    is_final: bool = False


class AudioBuffer:
    """
    Ring buffer for audio with speech detection.

    Accumulates audio chunks and emits frames when:
    - Silence detected (end of utterance)
    - Maximum duration reached
    - Force flush requested
    """

    def __init__(
        self,
        sample_rate: int = 16000,
        min_duration_ms: float = 500,
        max_duration_ms: float = 30000,
        silence_duration_ms: float = 700,
        chunk_size: int = 8000,  # 500ms at 16kHz stereo
    ):
        self._sample_rate = sample_rate
        self._min_duration_ms = min_duration_ms
        self._max_duration_ms = max_duration_ms
        self._silence_duration_ms = silence_duration_ms
        self._chunk_size = chunk_size

        self._buffer: bytearray = bytearray()
        self._speech_timestamps: list[float] = []
        self._last_speech_ms: float = 0.0
        self._total_audio_ms: float = 0.0
        self._lock = asyncio.Lock()

    async def add_chunk(self, chunk: AudioChunk) -> Optional[AudioFrame]:
        """
        Add audio chunk to buffer.

        Returns:
            AudioFrame if buffer should be flushed, None otherwise
        """
        async with self._lock:
            self._buffer.extend(chunk.data)
            chunk_duration_ms = len(chunk.data) / (self._sample_rate * 2) * 1000
            self._total_audio_ms += chunk_duration_ms

            if chunk.is_speech:
                self._last_speech_ms = self._total_audio_ms
                self._speech_timestamps.append(self._total_audio_ms)

            # Check if we should emit a frame
            buffer_duration_ms = len(self._buffer) / (self._sample_rate * 2) * 1000
            silence_ms = self._total_audio_ms - self._last_speech_ms

            # Emit if silence detected and enough audio
            if (
                buffer_duration_ms >= self._min_duration_ms
                and silence_ms >= self._silence_duration_ms
            ):
                return await self._flush(is_final=True)

            # Emit if max duration reached
            if buffer_duration_ms >= self._max_duration_ms:
                return await self._flush(is_final=False)

            return None

    async def flush(self) -> Optional[AudioFrame]:
        """Force flush the buffer."""
        async with self._lock:
            if len(self._buffer) > 0:
                return await self._flush(is_final=True)
            return None

    async def _flush(self, is_final: bool) -> AudioFrame:
        """Internal flush - must be called with lock held."""
        data = bytes(self._buffer)
        duration_ms = len(data) / (self._sample_rate * 2) * 1000

        frame = AudioFrame(
            data=data,
            duration_ms=duration_ms,
            sample_rate=self._sample_rate,
            is_final=is_final,
        )

        # Reset buffer
        self._buffer.clear()
        self._speech_timestamps.clear()

        logger.debug(f"Audio frame emitted: duration={duration_ms:.0f}ms, is_final={is_final}")
        return frame

    @property
    def duration_ms(self) -> float:
        """Current buffer duration in milliseconds."""
        return len(self._buffer) / (self._sample_rate * 2) * 1000

    def clear(self) -> None:
        """Clear the buffer."""
        self._buffer.clear()
        self._speech_timestamps.clear()
        self._last_speech_ms = 0.0
        self._total_audio_ms = 0.0


class SimpleVAD:
    """
    Simple energy-based voice activity detection.

    For production, consider using silero-vad or webrtcvad.
    This is a fast, CPU-only fallback.
    """

    def __init__(
        self,
        threshold: float = 0.01,
        frame_size_ms: int = 30,
        sample_rate: int = 16000,
    ):
        self._threshold = threshold
        self._frame_samples = int(sample_rate * frame_size_ms / 1000)
        self._sample_rate = sample_rate

    def is_speech(self, audio_bytes: bytes) -> bool:
        """
        Detect if audio contains speech based on energy.

        Args:
            audio_bytes: Raw int16 PCM audio

        Returns:
            True if speech detected
        """
        if len(audio_bytes) < 2:
            return False

        # Convert bytes to samples
        n_samples = len(audio_bytes) // 2
        samples = struct.unpack(f"<{n_samples}h", audio_bytes[:n_samples * 2])

        # Calculate RMS energy
        sum_sq = sum(s * s for s in samples)
        rms = (sum_sq / n_samples) ** 0.5

        # Normalize to [0, 1]
        normalized_rms = rms / 32768.0

        return normalized_rms > self._threshold


class AudioPipeline:
    """
    Complete audio ingestion pipeline.

    Workflow:
    1. Receive raw audio chunks from WebSocket
    2. Apply VAD to detect speech regions
    3. Buffer audio
    4. Emit frames for transcription
    """

    def __init__(
        self,
        sample_rate: int = 16000,
        min_duration_ms: float = 500,
        max_duration_ms: float = 30000,
        silence_duration_ms: float = 700,
        vad_threshold: float = 0.01,
    ):
        self._vad = SimpleVAD(threshold=vad_threshold, sample_rate=sample_rate)
        self._buffer = AudioBuffer(
            sample_rate=sample_rate,
            min_duration_ms=min_duration_ms,
            max_duration_ms=max_duration_ms,
            silence_duration_ms=silence_duration_ms,
        )
        self._sample_rate = sample_rate
        self._running = False
        self._chunk_queue: asyncio.Queue[bytes | None] = asyncio.Queue()
        self._frame_callback: Optional[Callable[[AudioFrame], None]] = None

    def set_frame_callback(self, callback: Callable[[AudioFrame], None]) -> None:
        """Set callback for when frames are ready."""
        self._frame_callback = callback

    async def ingest(self, audio_bytes: bytes) -> Optional[AudioFrame]:
        """
        Ingest raw audio bytes.

        Args:
            audio_bytes: Raw int16 PCM audio

        Returns:
            AudioFrame if ready for transcription
        """
        timestamp_ms = self._buffer.duration_ms
        is_speech = self._vad.is_speech(audio_bytes)

        chunk = AudioChunk(
            data=audio_bytes,
            timestamp_ms=timestamp_ms,
            is_speech=is_speech,
        )

        frame = await self._buffer.add_chunk(chunk)

        if frame and self._frame_callback:
            self._frame_callback(frame)

        return frame

    async def flush(self) -> Optional[AudioFrame]:
        """Flush any remaining audio."""
        frame = await self._buffer.flush()
        if frame and self._frame_callback:
            self._frame_callback(frame)
        return frame

    def clear(self) -> None:
        """Clear the pipeline."""
        self._buffer.clear()

    @property
    def buffer_duration_ms(self) -> float:
        """Current buffer duration."""
        return self._buffer.duration_ms


def audio_bytes_to_numpy(audio_bytes: bytes, sample_rate: int = 16000):
    """
    Convert raw bytes to numpy array for Whisper.

    Args:
        audio_bytes: Raw int16 PCM audio
        sample_rate: Sample rate (must be 16000 for Whisper)

    Returns:
        numpy array of float32 normalized to [-1, 1]
    """
    import numpy as np

    audio_int16 = np.frombuffer(audio_bytes, dtype=np.int16)
    audio_float32 = audio_int16.astype(np.float32) / 32768.0
    return audio_float32
