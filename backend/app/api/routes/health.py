"""
Health Check Endpoints

System health and model status monitoring.
"""

from fastapi import APIRouter

from app.inference.model_loader import model_loader

router = APIRouter()


@router.get("/")
async def health_check():
    """Basic health check."""
    return {"status": "healthy"}


@router.get("/ready")
async def readiness_check():
    """
    Readiness check - verifies models are loaded.

    Returns 200 when system is ready to process requests.
    """
    status = model_loader.status

    if status["all_loaded"]:
        return {
            "status": "ready",
            "models": status,
        }
    else:
        return {
            "status": "loading",
            "models": status,
        }


@router.get("/models")
async def model_status():
    """Get detailed model loading status."""
    return model_loader.status
