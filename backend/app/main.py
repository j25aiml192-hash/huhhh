"""
ArthSetu FastAPI Application

Production-grade application with:
- Proper lifecycle management
- Model loading on startup
- Graceful shutdown
- Comprehensive logging
"""

import asyncio
import logging
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings

# Configure logging before any other imports
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    stream=sys.stdout,
)

# Reduce noise from libraries
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("websockets").setLevel(logging.WARNING)
logging.getLogger("uvicorn.access").setLevel(logging.WARNING)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager.

    Startup:
    1. Setup directories
    2. Start inference queue
    3. Load all models
    4. Register handlers

    Shutdown:
    1. Stop inference queue
    2. Unload all models
    3. Cleanup
    """
    settings = get_settings()
    logger.info("=" * 60)
    logger.info("ArthSetu Backend Starting")
    logger.info(f"Debug: {settings.debug}")
    logger.info("=" * 60)

    # Setup directories
    settings.setup_directories()

    # Start inference queue
    from app.core.inference_queue import get_inference_queue

    queue = get_inference_queue()
    await queue.start()

    # Register handlers
    from app.api.websockets.realtime import setup_handlers

    setup_handlers()
    _register_inference_handlers()

    # Load models
    from app.inference.model_loader import get_model_loader

    loader = get_model_loader()
    success = await loader.load_all(warmup=settings.inference.warmup_on_start)

    if not success:
        logger.warning("Some models failed to load - check logs above")

    logger.info("=" * 60)
    logger.info("ArthSetu Backend Ready")
    logger.info(f"Listening on http://{settings.server.host}:{settings.server.port}")
    logger.info("=" * 60)

    yield

    # Shutdown
    logger.info("Shutting down...")

    # Stop queue
    await queue.stop()

    # Unload models
    await loader.unload_all()

    logger.info("ArthSetu Backend stopped")


def _register_inference_handlers():
    """Register all inference handlers with the queue."""
    from app.core.inference_queue import get_inference_queue

    queue = get_inference_queue()

    # LLM handler
    async def llm_handler(payload: dict, session_id: str | None):
        from app.inference.llm_engine import get_llm_engine

        engine = get_llm_engine()
        return await engine.generate_suggestions(
            last_utterance=payload["last_utterance"],
            context=payload.get("context", ""),
            n_suggestions=payload.get("n_suggestions", 3),
        )

    queue.register_handler("suggest", llm_handler)

    # Embedding handler
    async def embedding_handler(payload: dict, session_id: str | None):
        from app.inference.embedding_engine import get_embedding_engine

        engine = get_embedding_engine()
        return await engine.embed(payload["texts"])

    queue.register_handler("embed", embedding_handler)


# Create app
app = FastAPI(
    title="ArthSetu API",
    description="Privacy-first conversation assistant backend",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url=None,  # Disable ReDoc
)

# CORS
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.server.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Error handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled exception: {exc}")
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "detail": str(exc)},
    )


# Root endpoint
@app.get("/")
async def root():
    """API info."""
    return {
        "name": "ArthSetu API",
        "version": "1.0.0",
        "status": "running",
    }


# Import and include routers
from app.api.routes import health, transcribe, suggest, sessions, memory
from app.api.websockets import realtime

app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(transcribe.router, prefix="/api/transcribe", tags=["transcription"])
app.include_router(suggest.router, prefix="/api/suggest", tags=["suggestions"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(memory.router, prefix="/api/memory", tags=["memory"])
app.include_router(realtime.router, prefix="/ws", tags=["websocket"])


if __name__ == "__main__":
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.server.host,
        port=settings.server.port,
        workers=settings.server.workers,
        reload=settings.server.reload,
        log_level="info",
    )
