"""
Application Configuration

Centralized settings using Pydantic Settings for environment variable management.
All model paths, GPU settings, and runtime configuration live here.
"""

from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Server Configuration
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = False

    # CORS - Allow all origins for LAN access
    CORS_ORIGINS: List[str] = ["*"]

    # Paths
    BASE_DIR: Path = Path(__file__).parent.parent
    MODELS_DIR: Path = Path("./models")
    DATA_DIR: Path = Path("./data")

    # Whisper Configuration (Speech-to-Text)
    WHISPER_MODEL: str = "large-v3"
    WHISPER_COMPUTE_TYPE: str = "float16"  # float16 for RTX 4060
    WHISPER_DEVICE: str = "cuda"
    WHISPER_BEAM_SIZE: int = 5

    # LLM Configuration (Response Suggestions)
    LLM_MODEL: str = "llama-3.2-3b-q4_k_m.gguf"
    LLM_GPU_LAYERS: int = 35  # Offload layers to GPU
    LLM_CONTEXT_SIZE: int = 4096
    LLM_BATCH_SIZE: int = 512
    LLM_MAX_TOKENS: int = 256
    LLM_TEMPERATURE: float = 0.7

    # Embedding Configuration (Memory Search)
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"
    EMBEDDING_DEVICE: str = "cpu"  # Keep on CPU to save VRAM

    # Memory/Vector Store
    VECTOR_DB_DIR: Path = Path("./data/memory")

    # Session Configuration
    SESSION_DIR: Path = Path("./data/sessions")
    SESSION_MAX_AGE_DAYS: int = 30

    # GPU Safety
    MAX_VRAM_MB: int = 6500  # Leave headroom on 8GB GPU
    INFERENCE_TIMEOUT_SECONDS: float = 30.0

    @property
    def models_path(self) -> Path:
        """Absolute path to models directory."""
        return (self.BASE_DIR / self.MODELS_DIR).resolve()

    @property
    def data_path(self) -> Path:
        """Absolute path to data directory."""
        return (self.BASE_DIR / self.DATA_DIR).resolve()

    @property
    def whisper_model_path(self) -> Path:
        """Path to Whisper model directory."""
        return self.models_path / f"whisper-{self.WHISPER_MODEL}-ct2"

    @property
    def llm_model_path(self) -> Path:
        """Path to LLM GGUF file."""
        return self.models_path / self.LLM_MODEL


settings = Settings()
