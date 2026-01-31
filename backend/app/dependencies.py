"""
Dependency Injection

FastAPI dependencies for request-scoped resources and shared services.
"""

from typing import Annotated

from fastapi import Depends

from app.core.gpu_lock import GPULock, gpu_lock
from app.core.session_manager import SessionManager, session_manager
from app.inference.embedding_engine import EmbeddingEngine, embedding_engine
from app.inference.llm_engine import LLMEngine, llm_engine
from app.inference.whisper_engine import WhisperEngine, whisper_engine
from app.memory.vector_store import VectorStore, vector_store


def get_whisper() -> WhisperEngine:
    """Get Whisper engine instance."""
    return whisper_engine


def get_llm() -> LLMEngine:
    """Get LLM engine instance."""
    return llm_engine


def get_embeddings() -> EmbeddingEngine:
    """Get embedding engine instance."""
    return embedding_engine


def get_vector_store() -> VectorStore:
    """Get vector store instance."""
    return vector_store


def get_session_manager() -> SessionManager:
    """Get session manager instance."""
    return session_manager


def get_gpu_lock() -> GPULock:
    """Get GPU lock for safe inference."""
    return gpu_lock


# Type aliases for cleaner route signatures
WhisperDep = Annotated[WhisperEngine, Depends(get_whisper)]
LLMDep = Annotated[LLMEngine, Depends(get_llm)]
EmbeddingDep = Annotated[EmbeddingEngine, Depends(get_embeddings)]
VectorStoreDep = Annotated[VectorStore, Depends(get_vector_store)]
SessionManagerDep = Annotated[SessionManager, Depends(get_session_manager)]
GPULockDep = Annotated[GPULock, Depends(get_gpu_lock)]
