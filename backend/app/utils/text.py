"""
Text Utilities

Helper functions for text normalization and processing.
"""

import re
from typing import List


def normalize_text(text: str) -> str:
    """
    Normalize text for display.

    - Removes extra whitespace
    - Fixes common transcription artifacts
    - Normalizes punctuation
    """
    # Remove extra whitespace
    text = " ".join(text.split())

    # Fix common artifacts
    text = text.replace(" ,", ",")
    text = text.replace(" .", ".")
    text = text.replace(" ?", "?")
    text = text.replace(" !", "!")

    # Remove leading/trailing whitespace
    text = text.strip()

    return text


def split_sentences(text: str) -> List[str]:
    """
    Split text into sentences.

    Simple rule-based splitting on sentence-ending punctuation.
    """
    # Split on sentence endings
    sentences = re.split(r'(?<=[.!?])\s+', text)
    return [s.strip() for s in sentences if s.strip()]


def truncate_text(text: str, max_length: int, suffix: str = "...") -> str:
    """
    Truncate text to maximum length.

    Tries to break at word boundaries.
    """
    if len(text) <= max_length:
        return text

    # Find last space before max_length
    truncated = text[: max_length - len(suffix)]
    last_space = truncated.rfind(" ")

    if last_space > max_length // 2:
        truncated = truncated[:last_space]

    return truncated + suffix


def extract_keywords(text: str, min_length: int = 4) -> List[str]:
    """
    Extract potential keywords from text.

    Simple extraction - removes common words and short tokens.
    """
    # Common stop words to filter
    stop_words = {
        "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
        "of", "with", "by", "from", "is", "was", "are", "were", "be", "been",
        "being", "have", "has", "had", "do", "does", "did", "will", "would",
        "could", "should", "may", "might", "can", "this", "that", "these",
        "those", "i", "you", "he", "she", "it", "we", "they", "what", "which",
        "who", "when", "where", "why", "how", "all", "each", "every", "both",
        "few", "more", "most", "other", "some", "such", "no", "nor", "not",
        "only", "own", "same", "so", "than", "too", "very", "just", "also",
    }

    # Extract words
    words = re.findall(r'\b[a-zA-Z]+\b', text.lower())

    # Filter
    keywords = [
        w for w in words
        if len(w) >= min_length and w not in stop_words
    ]

    # Remove duplicates while preserving order
    seen = set()
    unique = []
    for kw in keywords:
        if kw not in seen:
            seen.add(kw)
            unique.append(kw)

    return unique
