"""
Suggestion Endpoints

Generate contextual response suggestions using LLM.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.inference_queue import Priority, get_inference_queue
from app.core.session_manager import get_session_manager

router = APIRouter()


class SuggestionRequest(BaseModel):
    """Request for response suggestions."""

    last_utterance: str = Field(..., min_length=1, max_length=1000)
    context: str = Field(default="", max_length=2000)
    session_id: str | None = Field(default=None)
    n_suggestions: int = Field(default=3, ge=1, le=5)


class SuggestionResponse(BaseModel):
    """Response with suggestions."""

    suggestions: list[str]
    session_id: str | None
    model_used: bool
    generation_ms: float


@router.post("/", response_model=SuggestionResponse)
async def get_suggestions(request: SuggestionRequest):
    """
    Generate response suggestions.

    Takes the last thing said and generates appropriate responses.
    Uses session context if session_id provided.
    """
    context = request.context

    # Get context from session if available
    if request.session_id and not context:
        session_manager = get_session_manager()
        session = await session_manager.get_session(request.session_id)
        if session:
            context = session.get_recent_context(max_entries=10)

    # Submit to queue
    queue = get_inference_queue()
    try:
        result = await queue.submit(
            task_type="suggest",
            priority=Priority.SUGGESTION,
            payload={
                "last_utterance": request.last_utterance,
                "context": context,
                "n_suggestions": request.n_suggestions,
            },
            session_id=request.session_id,
        )

        return SuggestionResponse(
            suggestions=result.suggestions,
            session_id=request.session_id,
            model_used=result.model_used,
            generation_ms=result.generation_ms,
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/quick")
async def quick_suggestion(last_utterance: str):
    """
    Quick suggestion without session context.

    Simplified endpoint for fast responses.
    """
    queue = get_inference_queue()
    try:
        result = await queue.submit(
            task_type="suggest",
            priority=Priority.SUGGESTION,
            payload={
                "last_utterance": last_utterance,
                "context": "",
                "n_suggestions": 3,
            },
        )

        return {"suggestions": result.suggestions}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
