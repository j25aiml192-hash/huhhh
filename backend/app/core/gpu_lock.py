"""
GPU Lock - Thread-safe GPU Access

Ensures single-threaded GPU access to prevent OOM errors on 8GB VRAM.
All inference operations must acquire this lock before using the GPU.
"""

import asyncio
from typing import Optional


class InferenceTimeoutError(Exception):
    """Raised when GPU lock acquisition times out."""

    pass


class GPULock:
    """Async mutex for safe GPU access."""

    def __init__(self) -> None:
        self._lock: asyncio.Lock = asyncio.Lock()
        self._current_operation: Optional[str] = None

    async def acquire(self, operation: str = "inference", timeout: float = 30.0) -> None:
        """
        Acquire GPU lock with timeout.

        Args:
            operation: Name of the operation (for debugging)
            timeout: Maximum wait time in seconds

        Raises:
            InferenceTimeoutError: If lock cannot be acquired within timeout
        """
        try:
            async with asyncio.timeout(timeout):
                await self._lock.acquire()
                self._current_operation = operation
        except asyncio.TimeoutError:
            raise InferenceTimeoutError(
                f"GPU busy with '{self._current_operation}', "
                f"timeout after {timeout}s waiting for '{operation}'"
            )

    def release(self) -> None:
        """Release the GPU lock."""
        self._current_operation = None
        if self._lock.locked():
            self._lock.release()

    async def __aenter__(self) -> "GPULock":
        """Context manager entry."""
        await self.acquire()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb) -> None:
        """Context manager exit."""
        self.release()

    @property
    def is_locked(self) -> bool:
        """Check if GPU is currently in use."""
        return self._lock.locked()

    @property
    def current_operation(self) -> Optional[str]:
        """Get name of current operation holding the lock."""
        return self._current_operation


# Global GPU lock instance
gpu_lock = GPULock()


def get_gpu_lock() -> GPULock:
    """Get the singleton GPU lock."""
    return gpu_lock

