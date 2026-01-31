"""
LLM Engine - Response Suggestions

Local LLaMA inference for generating contextual response suggestions.
Uses llama-cpp-python with GGUF quantized models.
"""

from typing import List, Optional

from app.config import settings


# Prompt template for generating suggestions
SUGGESTION_PROMPT = """You are an assistant helping a deaf or hard-of-hearing person participate in a conversation. Based on the conversation context, suggest 3 brief, natural responses they could say.

Conversation context:
{context}

The other person just said: "{last_utterance}"

Provide exactly 3 short, natural response options. Each should be a complete sentence or phrase the user could say. Be conversational, not formal.

Suggestions:
1."""


class LLMEngine:
    """
    LLaMA-based LLM for response suggestions.

    Uses llama-cpp-python for efficient local inference with GGUF models.
    """

    def __init__(self) -> None:
        self._model = None
        self._loaded = False

    async def load(self) -> None:
        """Load LLM into GPU memory."""
        if self._loaded:
            return

        try:
            from llama_cpp import Llama

            model_path = settings.llm_model_path
            if not model_path.exists():
                self._model = None
                self._loaded = True
                return

            self._model = Llama(
                model_path=str(model_path),
                n_gpu_layers=settings.LLM_GPU_LAYERS,
                n_ctx=settings.LLM_CONTEXT_SIZE,
                n_batch=settings.LLM_BATCH_SIZE,
                verbose=False,
            )
            self._loaded = True
        except ImportError:
            self._model = None
            self._loaded = True

    async def unload(self) -> None:
        """Unload model from memory."""
        self._model = None
        self._loaded = False

    def generate_suggestions(
        self,
        context: str,
        last_utterance: str,
        n_suggestions: int = 3,
    ) -> List[str]:
        """
        Generate response suggestions based on conversation context.

        Args:
            context: Recent conversation transcript
            last_utterance: What the other person just said
            n_suggestions: Number of suggestions to generate

        Returns:
            List of suggested responses
        """
        if not self._model:
            return self._fallback_suggestions(last_utterance)

        # Build prompt
        prompt = SUGGESTION_PROMPT.format(
            context=context[-2000:],  # Limit context length
            last_utterance=last_utterance,
        )

        # Generate
        try:
            response = self._model(
                prompt,
                max_tokens=settings.LLM_MAX_TOKENS,
                temperature=settings.LLM_TEMPERATURE,
                stop=["\n\n", "---", "4."],
            )

            text = response["choices"][0]["text"]
            return self._parse_suggestions(text, n_suggestions)
        except Exception:
            return self._fallback_suggestions(last_utterance)

    def _parse_suggestions(self, text: str, n: int) -> List[str]:
        """Parse numbered suggestions from LLM output."""
        suggestions = []
        lines = text.strip().split("\n")

        for line in lines:
            line = line.strip()
            # Remove number prefixes like "1.", "2.", etc.
            if line and line[0].isdigit() and "." in line[:3]:
                line = line.split(".", 1)[1].strip()
            if line:
                suggestions.append(line)
            if len(suggestions) >= n:
                break

        # Include first suggestion from the prompt continuation
        if not suggestions and text.strip():
            suggestions.append(text.strip().split("\n")[0])

        return suggestions[:n]

    def _fallback_suggestions(self, last_utterance: str) -> List[str]:
        """Provide fallback suggestions when LLM unavailable."""
        # Simple rule-based fallbacks
        last_lower = last_utterance.lower()

        if "?" in last_utterance:
            if any(w in last_lower for w in ["how are", "how's it"]):
                return [
                    "I'm doing well, thanks for asking!",
                    "Pretty good! How about you?",
                    "Can't complain. What about yourself?",
                ]
            elif any(w in last_lower for w in ["what do you think", "your opinion"]):
                return [
                    "I think that makes sense.",
                    "I'd need to think about that more.",
                    "Could you tell me more about it?",
                ]
            else:
                return [
                    "Could you repeat that?",
                    "I'm not sure, let me think.",
                    "That's a good question.",
                ]
        else:
            return [
                "That's interesting.",
                "I see what you mean.",
                "Tell me more about that.",
            ]

    @property
    def is_loaded(self) -> bool:
        """Check if model is loaded."""
        return self._loaded


# Global engine instance
llm_engine = LLMEngine()
