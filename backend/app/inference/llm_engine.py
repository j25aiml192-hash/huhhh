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
        model_path: str | Path,
        n_ctx: int = 2048,
        n_gpu_layers: int = 35,
        n_batch: int = 256,
        max_tokens: int = 128,
    ):
        self._model_path = Path(model_path)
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
                logger.warning(f"LLM model not found: {self._model_path}")
                return False

            try:
                logger.info(f"Loading LLM: {self._model_path.name}")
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
                logger.info(f"LLM loaded in {elapsed:.0f}ms")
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
        """
        Generate response suggestions.

        Args:
            last_utterance: What the other person just said
            context: Recent conversation context
            n_suggestions: Number of suggestions to generate

        Returns:
            SuggestionResult with suggestions
        """
        if not self._loaded:
            return SuggestionResult(
                suggestions=FALLBACK_SUGGESTIONS[:n_suggestions],
                model_used=False,
                generation_ms=0.0,
                tokens_generated=0,
            )

        # Build prompt
        prompt = self._build_prompt(last_utterance, context, n_suggestions)

        start = time.monotonic()

        try:
            # Generate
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

            # Parse suggestions
            suggestions = self._parse_suggestions(raw_text, n_suggestions)

            # Update stats
            self._total_generations += 1
            self._total_tokens += tokens
            self._total_generation_ms += generation_ms

            logger.debug(
                f"Generated {len(suggestions)} suggestions in {generation_ms:.0f}ms"
            )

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

    def _build_prompt(
        self, last_utterance: str, context: str, n_suggestions: int
    ) -> str:
        """Build the LLM prompt."""
        system = (
            "You are helping a deaf user respond in conversation. "
            "Generate short, natural responses they could say."
        )

        user_content = f'They said: "{last_utterance}"'
        if context:
            user_content = f"Context:\n{context}\n\n{user_content}"

        user_content += f"\n\nSuggest {n_suggestions} brief responses:"

        # Llama-3 instruction format
        prompt = f"""<|begin_of_text|><|start_header_id|>system<|end_header_id|>
{system}<|eot_id|><|start_header_id|>user<|end_header_id|>
{user_content}<|eot_id|><|start_header_id|>assistant<|end_header_id|>
"""
        return prompt

    def _parse_suggestions(self, raw_text: str, n_suggestions: int) -> list[str]:
        """Parse LLM output into suggestion list."""
        suggestions = []
        lines = raw_text.strip().split("\n")

        for line in lines:
            line = line.strip()
            # Remove numbering
            if line and line[0].isdigit():
                line = line.lstrip("0123456789.)-] ").strip()
            # Remove quotes
            line = line.strip('"\'')
            # Skip empty or very short
            if len(line) > 5:
                suggestions.append(line)
            if len(suggestions) >= n_suggestions:
                break

        # Pad with fallbacks if needed
        while len(suggestions) < n_suggestions:
            idx = len(suggestions) % len(FALLBACK_SUGGESTIONS)
            suggestions.append(FALLBACK_SUGGESTIONS[idx])

        return suggestions[:n_suggestions]

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def stats(self) -> dict:
        """Engine statistics."""
        return {
            "loaded": self._loaded,
            "model": self._model_path.name if self._loaded else None,
            "total_generations": self._total_generations,
            "total_tokens": self._total_tokens,
            "total_generation_ms": self._total_generation_ms,
            "avg_tokens_per_gen": (
                self._total_tokens / self._total_generations
                if self._total_generations > 0
                else 0.0
            ),
        }


# Singleton
_llm_instance: Optional[LLMEngine] = None


def get_llm_engine() -> LLMEngine:
    """Get or create singleton LLMEngine."""
    global _llm_instance
    if _llm_instance is None:
        from app.config import get_settings

        settings = get_settings()
        model_path = settings.models.models_dir / settings.models.llm_model
        _llm_instance = LLMEngine(
            model_path=model_path,
            n_ctx=settings.models.llm_n_ctx,
            n_gpu_layers=settings.models.llm_n_gpu_layers,
            n_batch=settings.models.llm_n_batch,
            max_tokens=settings.models.llm_max_tokens,
        )
    return _llm_instance
