"""
ArthSetu FastAPI Application

Production-grade application with:
- Proper lifecycle management
- Model loading on startup
- Graceful shutdown
- Comprehensive logging
"""

import logging
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings

# -------------------------------------------------------------------
# Logging
# -------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    stream=sys.stdout,
)

logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("websockets").setLevel(logging.WARNING)
logging.getLogger("uvicorn.access").setLevel(logging.WARNING)

logger = logging.getLogger(__name__)

# -------------------------------------------------------------------
# Lifespan
# -------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()

    logger.info("=" * 60)
    logger.info("ArthSetu Backend Starting")
    logger.info(f"Debug: {settings.debug}")
    logger.info("=" * 60)

    # Ensure directories exist
    settings.setup_directories()

    # Start inference queue
    from app.core.inference_queue import get_inference_queue
    queue = get_inference_queue()
    await queue.start()

    # Register websocket + inference handlers
    from app.api.websockets.realtime import setup_handlers
    setup_handlers()
    _register_inference_handlers()

    # Load models
    from app.inference.model_loader import get_model_loader
    loader = get_model_loader()
    success = await loader.load_all(
        warmup=settings.inference.warmup_on_start
    )

    if not success:
        logger.warning("Some models failed to load")

    logger.info("=" * 60)
    logger.info("ArthSetu Backend Ready")
    logger.info(f"Listening on http://{settings.server.host}:{settings.server.port}")
    logger.info("=" * 60)

    yield

    # Shutdown
    logger.info("Shutting down ArthSetu backend...")
    await queue.stop()
    await loader.unload_all()
    logger.info("Backend shutdown complete")


def _register_inference_handlers():
    from app.core.inference_queue import get_inference_queue
    queue = get_inference_queue()

    async def llm_handler(payload: dict, session_id: str | None):
        from app.inference.llm_engine import get_llm_engine
        engine = get_llm_engine()
        return await engine.generate_suggestions(
            last_utterance=payload["last_utterance"],
            context=payload.get("context", ""),
            n_suggestions=payload.get("n_suggestions", 3),
        )

    async def embedding_handler(payload: dict, session_id: str | None):
        from app.inference.embedding_engine import get_embedding_engine
        engine = get_embedding_engine()
        return await engine.embed(payload["texts"])

    queue.register_handler("suggest", llm_handler)
    queue.register_handler("embed", embedding_handler)

# -------------------------------------------------------------------
# App
# -------------------------------------------------------------------
app = FastAPI(
    title="ArthSetu API",
    description="Privacy-first conversation assistant backend",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url=None,
)

# -------------------------------------------------------------------
# ✅ FIXED CORS (THIS IS THE IMPORTANT PART)
# -------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------
# Error handling
# -------------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled exception")
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error"},
    )

# -------------------------------------------------------------------
# Routes
# -------------------------------------------------------------------
@app.get("/")
async def root():
    return {
        "name": "ArthSetu API",
        "version": "1.0.0",
        "status": "running",
    }

from app.api.routes import health, transcribe, suggest, sessions, memory
from app.api.websockets import realtime

app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(transcribe.router, prefix="/api/transcribe", tags=["transcription"])
app.include_router(suggest.router, prefix="/api/suggest", tags=["suggestions"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(memory.router, prefix="/api/memory", tags=["memory"])
app.include_router(realtime.router, prefix="/ws", tags=["websocket"])

# -------------------------------------------------------------------
# Entry
# -------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn
    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.server.host,
        port=settings.server.port,
        workers=1,
        reload=False,
    )
