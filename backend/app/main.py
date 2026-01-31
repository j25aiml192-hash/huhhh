"""
ArthSetu Backend - FastAPI Application Entry Point

Privacy-first, offline-capable conversation assistant for deaf/HoH users.
All AI inference runs locally - no cloud dependencies.
"""

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import health, memory, sessions, suggest, transcribe
from app.api.websockets import realtime
from app.config import settings
from app.inference.model_loader import model_loader


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Manage application lifespan - load/unload models."""
    # Startup: Load all models into GPU/memory
    await model_loader.load_all()
    yield
    # Shutdown: Cleanup resources
    await model_loader.unload_all()


app = FastAPI(
    title="ArthSetu API",
    description="Privacy-first conversation assistant for deaf and hard-of-hearing users",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)

# CORS configuration for LAN access from phone
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register REST API routes
app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(transcribe.router, prefix="/api/transcribe", tags=["transcription"])
app.include_router(suggest.router, prefix="/api/suggest", tags=["suggestions"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(memory.router, prefix="/api/memory", tags=["memory"])

# Register WebSocket routes
app.include_router(realtime.router, prefix="/ws", tags=["websocket"])


@app.get("/")
async def root():
    """Root endpoint - API info."""
    return {
        "name": "ArthSetu API",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs" if settings.DEBUG else None,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
    )
