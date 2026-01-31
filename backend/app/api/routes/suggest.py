"""
Response Suggestion Endpoints

Generate contextual response suggestions for the user.
"""

from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from app.core.gpu_lock import gpu_lock
from app.core.session_manager import session_manager
from app.inference.llm_engine import llm_engine

router = APIRouter()


class SuggestionRequest(BaseModel):
    """Request for response suggestions."""

    session_id: Optional[str] = None
    last_utterance: str
    context: Optional[str] = None
    n_suggestions: int = 3


class SuggestionResponse(BaseModel):
    """Response with suggestions."""

    suggestions: List[str]
    session_id: Optional[str] = None


@router.post("/", response_model=SuggestionResponse)
async def get_suggestions(request: SuggestionRequest):
    """
    Generate response suggestions based on conversation context.

    Args:
        request: Suggestion request with last utterance and optional context

    Returns:
        List of suggested responses
    """
    # Get context from session if available
    context = request.context
    if not context and request.session_id:
        session = session_manager.get(request.session_id)
        if session:
            context = session.get_recent_context()

    # Generate suggestions with GPU lock
    async with gpu_lock:
        suggestions = llm_engine.generate_suggestions(
            context=context or "",
            last_utterance=request.last_utterance,
            n_suggestions=request.n_suggestions,
        )

    return SuggestionResponse(
        suggestions=suggestions,
        session_id=request.session_id,
    )


@router.post("/quick")
async def quick_suggestions(last_utterance: str):
    """
    Quick suggestions without session context.

    Faster but less contextual.
    """
    async with gpu_lock:
        suggestions = llm_engine.generate_suggestions(
            context="",
            last_utterance=last_utterance,
            n_suggestions=3,
        )

    return {"suggestions": suggestions}
