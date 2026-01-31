"""Tests for suggestion functionality."""

import pytest


def test_quick_suggestions(client):
    """Test quick suggestions endpoint."""
    response = client.post(
        "/api/suggest/quick",
        params={"last_utterance": "How are you doing today?"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "suggestions" in data
    assert isinstance(data["suggestions"], list)


def test_suggestions_with_context(client):
    """Test suggestions with full context."""
    response = client.post(
        "/api/suggest/",
        json={
            "last_utterance": "What do you think about that?",
            "context": "We were discussing the project timeline.",
            "n_suggestions": 3,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "suggestions" in data
    assert len(data["suggestions"]) <= 3
