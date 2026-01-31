"""Suggestion schemas."""

from typing import List, Optional

from pydantic import BaseModel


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
