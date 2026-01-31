"""Tests for memory functionality."""

import pytest


def test_memory_stats(client):
    """Test memory stats endpoint."""
    response = client.get("/api/memory/stats")
    assert response.status_code == 200
    data = response.json()
    assert "total_memories" in data


def test_memory_search_empty(client):
    """Test memory search with no results."""
    response = client.get("/api/memory/search", params={"q": "test query"})
    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert "query" in data
