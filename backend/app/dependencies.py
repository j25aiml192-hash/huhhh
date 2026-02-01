"""
Dependency Injection

FastAPI dependencies for request-scoped resources and shared services.
Uses getter functions instead of module-level singletons to avoid
import-time side effects.
"""

from typing import Annotated

from fastapi import Depends

from app.core.gpu_lock import GPULock, get_gpu_lock
from app.core.session_manager import SessionManager, get_session_manager
from app.inference.embedding_engine import EmbeddingEngine, get_embedding_engine
from app.inference.llm_engine import LLMEngine, get_llm_engine
from app.inference.whisper_engine import WhisperEngine, get_whisper_engine
from app.memory.vector_store import VectorStore, get_vector_store


def get_whisper() -> WhisperEngine:
    """Get Whisper engine instance."""
    return get_whisper_engine()


def get_llm() -> LLMEngine:
    """Get LLM engine instance."""
    return get_llm_engine()


def get_embeddings() -> EmbeddingEngine:
    """Get embedding engine instance."""
    return get_embedding_engine()


def get_vector() -> VectorStore:
    """Get vector store instance."""
    return get_vector_store()


def get_sessions() -> SessionManager:
    """Get session manager instance."""
    return get_session_manager()


def get_gpu() -> GPULock:
    """Get GPU lock for safe inference."""
    return get_gpu_lock()


# Type aliases for cleaner route signatures
WhisperDep = Annotated[WhisperEngine, Depends(get_whisper)]
LLMDep = Annotated[LLMEngine, Depends(get_llm)]
EmbeddingDep = Annotated[EmbeddingEngine, Depends(get_embeddings)]
VectorStoreDep = Annotated[VectorStore, Depends(get_vector)]
SessionManagerDep = Annotated[SessionManager, Depends(get_sessions)]
GPULockDep = Annotated[GPULock, Depends(get_gpu)]
