"""Tests for transcription functionality."""

import pytest


def test_health_check(client):
    """Test health endpoint returns healthy."""
    response = client.get("/health/")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_root_endpoint(client):
    """Test root endpoint returns API info."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "ArthSetu API"
    assert "version" in data


def test_model_status(client):
    """Test model status endpoint."""
    response = client.get("/health/models")
    assert response.status_code == 200
    data = response.json()
    assert "whisper" in data
    assert "llm" in data
    assert "embeddings" in data
