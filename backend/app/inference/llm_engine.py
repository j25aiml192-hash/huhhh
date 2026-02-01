"""
LLM Engine for Response Suggestions

Uses llama-cpp-python for efficient local inference.
Optimized for RTX 4060 with controlled memory usage.
"""

import asyncio
import logging
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger(__name__)


# Fallback suggestions when LLM is unavailable
FALLBACK_SUGGESTIONS = [
    "Could you repeat that?",
    "I understand.",
    "Tell me more about that.",
    "That's interesting.",
    "I need a moment to think about that.",
]


@dataclass
class SuggestionResult:
    """Result from LLM suggestion generation."""

    suggestions: list[str]
    model_used: bool
    generation_ms: float
    tokens_generated: int

    def to_dict(self) -> dict:
        return {
            "suggestions": self.suggestions,
            "model_used": self.model_used,
            "generation_ms": self.generation_ms,
            "tokens_generated": self.tokens_generated,
        }


class LLMEngine:
    """
    LLM engine for generating contextual response suggestions.

    Uses llama-cpp-python with GPU offloading.
    Falls back to rule-based suggestions if model unavailable.
    """

    def __init__(
        self,
        model_path: Path,
        n_ctx: int,
        n_gpu_layers: int,
        n_batch: int,
        max_tokens: int,
    ):
        self._model_path = model_path.resolve()
        self._n_ctx = n_ctx
        self._n_gpu_layers = n_gpu_layers
        self._n_batch = n_batch
        self._max_tokens = max_tokens

        self._model: Any = None
        self._loaded = False
        self._lock = asyncio.Lock()

        # Stats
        self._total_generations = 0
        self._total_tokens = 0
        self._total_generation_ms = 0.0

    async def load(self) -> bool:
        """Load the LLM model."""
        async with self._lock:
            if self._loaded:
                return True

            if not self._model_path.exists():
                logger.error(f"LLM model file does NOT exist: {self._model_path}")
                return False

            try:
                logger.info(f"Loading LLM from: {self._model_path}")
                start = time.monotonic()

                from llama_cpp import Llama

                self._model = await asyncio.to_thread(
                    Llama,
                    model_path=str(self._model_path),
                    n_ctx=self._n_ctx,
                    n_gpu_layers=self._n_gpu_layers,
                    n_batch=self._n_batch,
                    verbose=False,
                )

                elapsed = (time.monotonic() - start) * 1000
                self._loaded = True
                logger.info(f"LLM loaded successfully in {elapsed:.0f}ms")
                return True

            except Exception as e:
                logger.exception(f"Failed to load LLM: {e}")
                return False

    async def unload(self) -> None:
        """Unload model to free VRAM."""
        async with self._lock:
            if self._model is not None:
                del self._model
                self._model = None
                self._loaded = False

                try:
                    import torch
                    if torch.cuda.is_available():
                        torch.cuda.empty_cache()
                except ImportError:
                    pass

                logger.info("LLM model unloaded")

    async def generate_suggestions(
        self,
        last_utterance: str,
        context: str = "",
        n_suggestions: int = 3,
    ) -> SuggestionResult:
        """Generate response suggestions."""
        if not self._loaded:
            return SuggestionResult(
                suggestions=FALLBACK_SUGGESTIONS[:n_suggestions],
                model_used=False,
                generation_ms=0.0,
                tokens_generated=0,
            )

        prompt = self._build_prompt(last_utterance, context, n_suggestions)
        start = time.monotonic()

        try:
            output = await asyncio.to_thread(
                self._model,
                prompt,
                max_tokens=self._max_tokens,
                temperature=0.7,
                top_p=0.9,
                stop=["\n\n", "---", "###"],
            )

            generation_ms = (time.monotonic() - start) * 1000
            raw_text = output["choices"][0]["text"]
            tokens = output["usage"]["completion_tokens"]

            suggestions = self._parse_suggestions(raw_text, n_suggestions)

            self._total_generations += 1
            self._total_tokens += tokens
            self._total_generation_ms += generation_ms

            return SuggestionResult(
                suggestions=suggestions,
                model_used=True,
                generation_ms=generation_ms,
                tokens_generated=tokens,
            )

        except Exception as e:
            logger.error(f"LLM generation failed: {e}")
            return SuggestionResult(
                suggestions=FALLBACK_SUGGESTIONS[:n_suggestions],
                model_used=False,
                generation_ms=0.0,
                tokens_generated=0,
            )

    def _build_prompt(self, last_utterance: str, context: str, n: int) -> str:
        system = (
            "You are helping a deaf user respond in conversation. "
            "Generate short, natural responses they could say."
        )

        user = f'They said: "{last_utterance}"'
        if context:
            user = f"Context:\n{context}\n\n{user}"

        user += f"\n\nSuggest {n} brief responses:"

        return f"""<|begin_of_text|><|start_header_id|>system<|end_header_id|>
{system}<|eot_id|><|start_header_id|>user<|end_header_id|>
{user}<|eot_id|><|start_header_id|>assistant<|end_header_id|>
"""

    def _parse_suggestions(self, raw_text: str, n: int) -> list[str]:
        suggestions = []
        for line in raw_text.splitlines():
            line = line.strip().lstrip("0123456789.-) ").strip("\"'")
            if len(line) > 5:
                suggestions.append(line)
            if len(suggestions) >= n:
                break

        while len(suggestions) < n:
            suggestions.append(FALLBACK_SUGGESTIONS[len(suggestions)])

        return suggestions[:n]


# =========================
# SINGLETON
# =========================

_llm_instance: Optional[LLMEngine] = None


def get_llm_engine() -> LLMEngine:
    global _llm_instance
    if _llm_instance is None:
        from app.config import get_settings

        settings = get_settings()

        _llm_instance = LLMEngine(
            model_path=settings.models.llm_model_path,
            n_ctx=settings.models.llm_n_ctx,
            n_gpu_layers=settings.models.llm_n_gpu_layers,
            n_batch=settings.models.llm_n_batch,
            max_tokens=settings.models.llm_max_tokens,
        )

    return _llm_instance
