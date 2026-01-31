"""Test configuration and fixtures."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    """Create test client."""
    return TestClient(app)


@pytest.fixture
def sample_audio():
    """Generate sample audio data (silence)."""
    import numpy as np

    # 1 second of silence at 16kHz
    samples = np.zeros(16000, dtype=np.int16)
    return samples.tobytes()
