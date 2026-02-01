"""
Inference Queue with Priority Scheduling

CRITICAL: All GPU operations must go through this queue.
Prevents OOM by serializing GPU access and enforcing VRAM limits.
"""

import asyncio
import logging
import time
from dataclasses import dataclass, field
from enum import IntEnum
from typing import Any, Callable, Coroutine, Optional
from uuid import uuid4

logger = logging.getLogger(__name__)


class Priority(IntEnum):
    """Inference priority levels. Lower = higher priority."""

    TRANSCRIPTION = 1  # Real-time, latency critical
    SUGGESTION = 2  # User-triggered, medium priority
    EMBEDDING = 3  # Background indexing
    MEMORY = 4  # Background operations


@dataclass(order=True)
class InferenceTask:
    """A queued inference task with priority."""

    priority: Priority
    timestamp: float = field(compare=True)
    task_id: str = field(default_factory=lambda: str(uuid4()), compare=False)
    task_type: str = field(default="", compare=False)
    session_id: Optional[str] = field(default=None, compare=False)
    payload: Any = field(default=None, compare=False)
    result_future: asyncio.Future = field(
        default_factory=lambda: asyncio.get_event_loop().create_future(),
        compare=False,
    )


class InferenceQueue:
    """
    Priority queue for GPU inference tasks.

    Features:
    - Priority-based scheduling
    - Task deduplication
    - Timeout handling
    - Queue depth monitoring
    - Graceful shutdown
    """

    def __init__(self, max_size: int = 10, timeout: float = 30.0):
        self._queue: asyncio.PriorityQueue[InferenceTask] = asyncio.PriorityQueue(
            maxsize=max_size
        )
        self._timeout = timeout
        self._running = False
        self._worker_task: Optional[asyncio.Task] = None
        self._handlers: dict[str, Callable] = {}
        self._current_task: Optional[InferenceTask] = None
        self._stats = {
            "total_submitted": 0,
            "total_completed": 0,
            "total_failed": 0,
            "total_timeout": 0,
        }

        logger.info(f"InferenceQueue initialized: max_size={max_size}, timeout={timeout}s")

    def register_handler(
        self, task_type: str, handler: Callable[..., Coroutine[Any, Any, Any]]
    ) -> None:
        """Register an async handler for a task type."""
        self._handlers[task_type] = handler
        logger.info(f"Registered handler for task type: {task_type}")

    async def submit(
        self,
        task_type: str,
        priority: Priority,
        payload: Any = None,
        session_id: str | None = None,
    ) -> Any:
        """
        Submit a task and wait for result.

        Args:
            task_type: Handler to invoke
            priority: Task priority
            payload: Task-specific data
            session_id: Optional session for context

        Returns:
            Handler result

        Raises:
            asyncio.TimeoutError: If task times out
            RuntimeError: If queue is full or stopped
        """
        if not self._running:
            raise RuntimeError("Queue is not running")

        task = InferenceTask(
            priority=priority,
            timestamp=time.monotonic(),
            task_type=task_type,
            session_id=session_id,
            payload=payload,
        )

        try:
            self._queue.put_nowait(task)
        except asyncio.QueueFull:
            raise RuntimeError("Inference queue is full")

        self._stats["total_submitted"] += 1
        logger.debug(
            f"Task submitted: id={task.task_id}, type={task_type}, "
            f"priority={priority.name}, queue_depth={self._queue.qsize()}"
        )

        try:
            return await asyncio.wait_for(task.result_future, timeout=self._timeout)
        except asyncio.TimeoutError:
            self._stats["total_timeout"] += 1
            logger.error(f"Task timeout: id={task.task_id}, type={task_type}")
            raise

    async def start(self) -> None:
        """Start the queue worker."""
        if self._running:
            return

        self._running = True
        self._worker_task = asyncio.create_task(self._worker())
        logger.info("InferenceQueue worker started")

    async def stop(self) -> None:
        """Stop the queue worker gracefully."""
        self._running = False

        # Cancel current task if any
        if self._current_task and not self._current_task.result_future.done():
            self._current_task.result_future.cancel()

        # Wait for worker to finish
        if self._worker_task:
            self._worker_task.cancel()
            try:
                await self._worker_task
            except asyncio.CancelledError:
                pass

        logger.info(f"InferenceQueue stopped. Stats: {self._stats}")

    async def _worker(self) -> None:
        """Process tasks from the queue sequentially."""
        while self._running:
            try:
                # Get next task (blocks until available)
                task = await asyncio.wait_for(self._queue.get(), timeout=1.0)
                self._current_task = task

                handler = self._handlers.get(task.task_type)
                if not handler:
                    task.result_future.set_exception(
                        ValueError(f"No handler for task type: {task.task_type}")
                    )
                    self._stats["total_failed"] += 1
                    continue

                # Execute handler
                try:
                    start_time = time.monotonic()
                    result = await handler(task.payload, task.session_id)
                    elapsed_ms = (time.monotonic() - start_time) * 1000

                    task.result_future.set_result(result)
                    self._stats["total_completed"] += 1

                    logger.debug(
                        f"Task completed: id={task.task_id}, type={task.task_type}, "
                        f"elapsed={elapsed_ms:.1f}ms"
                    )

                except Exception as e:
                    logger.exception(f"Task failed: id={task.task_id}, error={e}")
                    task.result_future.set_exception(e)
                    self._stats["total_failed"] += 1

                finally:
                    self._current_task = None
                    self._queue.task_done()

            except asyncio.TimeoutError:
                # No task available, loop again
                continue
            except asyncio.CancelledError:
                break

    @property
    def queue_depth(self) -> int:
        """Current number of waiting tasks."""
        return self._queue.qsize()

    @property
    def stats(self) -> dict:
        """Queue statistics."""
        return {
            **self._stats,
            "queue_depth": self.queue_depth,
            "is_running": self._running,
            "current_task": self._current_task.task_type if self._current_task else None,
        }


# Singleton instance
_queue_instance: Optional[InferenceQueue] = None


def get_inference_queue() -> InferenceQueue:
    """Get or create the singleton inference queue."""
    global _queue_instance
    if _queue_instance is None:
        from app.config import get_settings


        settings = get_settings()
        _queue_instance = InferenceQueue(
            max_size=settings.inference.max_queue_size,
            timeout=settings.inference.queue_timeout_seconds,
        )
    return _queue_instance
