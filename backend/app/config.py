"""
Enhanced Configuration with Production Settings

Correct hybrid model loading:
- Whisper & Embeddings → HuggingFace cache
- LLM (llama.cpp) → Local GGUF file (REQUIRED)
"""

from pathlib import Path
from functools import lru_cache
from typing import Optional

from pydantic import Field
from pydantic_settings import BaseSettings


# =========================
# SERVER SETTINGS
# =========================

class ServerSettings(BaseSettings):
    host: str = "0.0.0.0"
    port: int = 8000
    workers: int = 1              # MUST be 1 for GPU safety
    reload: bool = False

    cors_origins: list[str] = Field(default_factory=lambda: ["*"])

    max_audio_size_mb: int = 50
    request_timeout_seconds: int = 30


# =========================
# MODEL SETTINGS
# =========================

class ModelSettings(BaseSettings):
    """
    Model configuration.
    """

    # Whisper (HF-managed)
    whisper_model: str = "medium.en"

    # LLM (local GGUF)
    llm_model: str = "llama-3.2-3b-q4_k_m.gguf"

    # Embeddings
    embedding_model: str = "all-MiniLM-L6-v2"

    # Base directory for local models
    llm_models_dir: Path = Path("models/llm")

    # Derived path (USED BY CODE)
    @property
    def llm_model_path(self) -> Path:
        return self.llm_models_dir / self.llm_model

    # Whisper
    whisper_device: str = "cuda"
    whisper_compute_type: str = "float16"
    whisper_beam_size: int = 1
    whisper_language: str = "en"

    # LLM runtime
    llm_n_ctx: int = 2048
    llm_n_gpu_layers: int = 35
    llm_n_batch: int = 256
    llm_max_tokens: int = 128

    # Embeddings
    embedding_device: str = "cpu"
    embedding_batch_size: int = 32


# =========================
# AUDIO SETTINGS
# =========================

class AudioSettings(BaseSettings):
    sample_rate: int = 16000
    channels: int = 1
    sample_width: int = 2

    chunk_duration_ms: int = 500

    @property
    def chunk_samples(self) -> int:
        return int(self.sample_rate * self.chunk_duration_ms / 1000)

    @property
    def chunk_bytes(self) -> int:
        return self.chunk_samples * self.sample_width * self.channels

    vad_mode: int = 3
    vad_frame_duration_ms: int = 30
    speech_threshold: float = 0.7
    silence_duration_ms: int = 700

    max_buffer_seconds: float = 30.0
    min_transcription_seconds: float = 0.5


# =========================
# SESSION & STORAGE
# =========================

class SessionSettings(BaseSettings):
    data_dir: Path = Path("data")
    sessions_dir: Path = Path("data/sessions")
    memory_dir: Path = Path("data/memory")

    max_transcript_entries: int = 1000
    max_context_tokens: int = 1500
    session_timeout_minutes: int = 30

    memory_chunk_size: int = 512
    memory_overlap: int = 64


# =========================
# INFERENCE QUEUE
# =========================

class InferenceSettings(BaseSettings):
    max_queue_size: int = 10
    queue_timeout_seconds: float = 30.0

    priority_transcription: int = 1
    priority_suggestion: int = 2
    priority_embedding: int = 3
    priority_memory: int = 4

    max_batch_wait_ms: int = 100
    warmup_on_start: bool = True


# =========================
# ROOT SETTINGS
# =========================

class Settings(BaseSettings):
    server: ServerSettings = Field(default_factory=ServerSettings)
    models: ModelSettings = Field(default_factory=ModelSettings)
    audio: AudioSettings = Field(default_factory=AudioSettings)
    session: SessionSettings = Field(default_factory=SessionSettings)
    inference: InferenceSettings = Field(default_factory=InferenceSettings)

    debug: bool = False
    log_level: str = "INFO"

    class Config:
        env_prefix = "ARTHSETU_"
        env_nested_delimiter = "__"
        env_file = ".env"

    def setup_directories(self) -> None:
        self.session.data_dir.mkdir(parents=True, exist_ok=True)
        self.session.sessions_dir.mkdir(parents=True, exist_ok=True)
        self.session.memory_dir.mkdir(parents=True, exist_ok=True)
        self.models.llm_models_dir.mkdir(parents=True, exist_ok=True)


# =========================
# SINGLETON ACCESS
# =========================

@lru_cache()
def get_settings() -> Settings:
    settings = Settings()
    settings.setup_directories()
    return settings
