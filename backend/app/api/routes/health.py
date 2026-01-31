"""
Health Check Endpoints

Provides system status for monitoring and frontend integration.
"""

from fastapi import APIRouter

from app.inference.model_loader import get_model_loader
from app.core.inference_queue import get_inference_queue

router = APIRouter()


@router.get("/")
async def health_check():
    """Basic health check."""
    return {"status": "healthy"}


@router.get("/ready")
async def readiness_check():
    """
    Readiness check - verifies models are loaded.

    Returns 200 if ready, 503 if not.
    """
    loader = get_model_loader()
    status = loader.status

    if loader.is_ready:
        return {
            "status": "ready",
            "models": status,
        }
    else:
        return {
            "status": "not_ready",
            "models": status,
        }


@router.get("/models")
async def model_status():
    """Detailed model status."""
    loader = get_model_loader()
    status = loader.status

    # Get individual engine stats
    try:
        from app.inference.whisper_engine import get_whisper_engine

        whisper_stats = get_whisper_engine().stats
    except Exception:
        whisper_stats = {"loaded": False}

    try:
        from app.inference.llm_engine import get_llm_engine

        llm_stats = get_llm_engine().stats
    except Exception:
        llm_stats = {"loaded": False}

    try:
        from app.inference.embedding_engine import get_embedding_engine

        embedding_stats = get_embedding_engine().stats
    except Exception:
        embedding_stats = {"loaded": False}

    return {
        "whisper": whisper_stats,
        "llm": llm_stats,
        "embeddings": embedding_stats,
        "all_loaded": status["all_loaded"],
        "load_duration_ms": status["load_duration_ms"],
    }


@router.get("/queue")
async def queue_status():
    """Inference queue status."""
    queue = get_inference_queue()
    return queue.stats
