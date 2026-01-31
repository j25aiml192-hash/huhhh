"""
Message Queue

Async queue for managing inference requests.
Ensures ordered processing and prevents request flooding.
"""

import asyncio
from dataclasses import dataclass
from typing import Any, Callable, Generic, TypeVar

T = TypeVar("T")


@dataclass
class QueueItem(Generic[T]):
    """Item in the inference queue."""

    id: str
    data: Any
    future: asyncio.Future[T]


class InferenceQueue(Generic[T]):
    """Async queue for inference requests."""

    def __init__(self, max_size: int = 100) -> None:
        self._queue: asyncio.Queue[QueueItem[T]] = asyncio.Queue(maxsize=max_size)
        self._processing = False

    async def submit(
        self,
        request_id: str,
        data: Any,
        processor: Callable[[Any], T],
    ) -> T:
        """
        Submit a request to the queue and wait for result.

        Args:
            request_id: Unique ID for the request
            data: Data to process
            processor: Function to call with the data

        Returns:
            Result from the processor
        """
        loop = asyncio.get_event_loop()
        future: asyncio.Future[T] = loop.create_future()

        item = QueueItem(id=request_id, data=data, future=future)
        await self._queue.put(item)

        # Start processor if not running
        if not self._processing:
            asyncio.create_task(self._process_queue(processor))

        return await future

    async def _process_queue(self, processor: Callable[[Any], T]) -> None:
        """Process items in the queue."""
        self._processing = True
        try:
            while not self._queue.empty():
                item = await self._queue.get()
                try:
                    result = processor(item.data)
                    item.future.set_result(result)
                except Exception as e:
                    item.future.set_exception(e)
                finally:
                    self._queue.task_done()
        finally:
            self._processing = False

    @property
    def size(self) -> int:
        """Current queue size."""
        return self._queue.qsize()

    @property
    def is_processing(self) -> bool:
        """Check if queue is being processed."""
        return self._processing
