"""
Enhanced Configuration with Production Settings

Centralized settings optimized for RTX 4060 (8GB VRAM) deployment.
All constraints are hard-coded to prevent accidental OOM.
"""

import os
from pathlib import Path
from typing import Optional
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings


class ServerSettings(BaseSettings):
    """Server configuration."""

    host: str = "0.0.0.0"
    port: int = 8000
    workers: int = 1  # FIXED: Single worker for GPU safety
    reload: bool = False

    # CORS - allow LAN access
    cors_origins: list[str] = Field(default_factory=lambda: ["*"])

    # Request limits
    max_audio_size_mb: int = 50
    request_timeout_seconds: int = 30


class ModelSettings(BaseSettings):
    """Model configuration - tuned for RTX 4060 8GB."""

    # Paths
    models_dir: Path = Path("models")
    whisper_model: str = "medium.en"  # ~1.5GB VRAM
    llm_model: str = "llama-3.2-3b-q4_k_m.gguf"  # ~2.5GB VRAM
    embedding_model: str = "all-MiniLM-L6-v2"  # CPU only

    # FIXED VRAM budget (do not exceed)
    whisper_vram_mb: int = 1500
    llm_vram_mb: int = 2500
    total_vram_budget_mb: int = 6000  # Leave 2GB headroom

    # Whisper settings
    whisper_compute_type: str = "float16"
    whisper_device: str = "cuda"
    whisper_beam_size: int = 1  # Greedy for speed
    whisper_language: str = "en"

    # LLM settings
    llm_n_ctx: int = 2048  # Context window
    llm_n_gpu_layers: int = 35  # All layers on GPU
    llm_n_batch: int = 256
    llm_max_tokens: int = 128  # Short responses

    # Embedding settings (CPU)
    embedding_device: str = "cpu"
    embedding_batch_size: int = 32


class AudioSettings(BaseSettings):
    """Audio pipeline configuration."""

    # Input format (expected from frontend)
    sample_rate: int = 16000
    channels: int = 1
    sample_width: int = 2  # 16-bit
    chunk_duration_ms: int = 500  # 500ms chunks

    # Calculated buffer size
    @property
    def chunk_samples(self) -> int:
        return int(self.sample_rate * self.chunk_duration_ms / 1000)

    @property
    def chunk_bytes(self) -> int:
        return self.chunk_samples * self.sample_width * self.channels

    # VAD settings
    vad_mode: int = 3  # Aggressive
    vad_frame_duration_ms: int = 30
    speech_threshold: float = 0.7
    silence_duration_ms: int = 700  # End of utterance detection

    # Buffering
    max_buffer_seconds: float = 30.0
    min_transcription_seconds: float = 0.5


class SessionSettings(BaseSettings):
    """Session management configuration."""

    data_dir: Path = Path("data")
    sessions_dir: Path = Path("data/sessions")
    memory_dir: Path = Path("data/memory")

    # Limits
    max_transcript_entries: int = 1000
    max_context_tokens: int = 1500
    session_timeout_minutes: int = 30

    # Memory extraction
    memory_chunk_size: int = 512
    memory_overlap: int = 64


class InferenceSettings(BaseSettings):
    """Inference queue and orchestration."""

    # Queue settings
    max_queue_size: int = 10
    queue_timeout_seconds: float = 30.0

    # Priority levels (lower = higher priority)
    priority_transcription: int = 1
    priority_suggestion: int = 2
    priority_embedding: int = 3
    priority_memory: int = 4

    # Batch settings
    max_batch_wait_ms: int = 100

    # Warmup
    warmup_on_start: bool = True


class Settings(BaseSettings):
    """Root settings container."""

    server: ServerSettings = Field(default_factory=ServerSettings)
    models: ModelSettings = Field(default_factory=ModelSettings)
    audio: AudioSettings = Field(default_factory=AudioSettings)
    session: SessionSettings = Field(default_factory=SessionSettings)
    inference: InferenceSettings = Field(default_factory=InferenceSettings)

    # Environment
    debug: bool = False
    log_level: str = "INFO"

    class Config:
        env_prefix = "ARTHSETU_"
        env_nested_delimiter = "__"
        env_file = ".env"

    def setup_directories(self) -> None:
        """Create required directories."""
        self.models.models_dir.mkdir(parents=True, exist_ok=True)
        self.session.data_dir.mkdir(parents=True, exist_ok=True)
        self.session.sessions_dir.mkdir(parents=True, exist_ok=True)
        self.session.memory_dir.mkdir(parents=True, exist_ok=True)


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    settings = Settings()
    settings.setup_directories()
    return settings
