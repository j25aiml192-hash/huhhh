"""
Audio Utilities

Helper functions for audio preprocessing and format conversion.
"""

import numpy as np


def bytes_to_float32(audio_bytes: bytes) -> np.ndarray:
    """
    Convert raw audio bytes to float32 array.

    Assumes 16-bit signed int, 16kHz mono PCM.
    """
    audio_array = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32)
    # Normalize to [-1, 1]
    audio_array /= 32768.0
    return audio_array


def float32_to_bytes(audio_array: np.ndarray) -> bytes:
    """Convert float32 array to raw audio bytes."""
    # Denormalize from [-1, 1] to int16 range
    int16_array = (audio_array * 32768.0).astype(np.int16)
    return int16_array.tobytes()


def resample_audio(
    audio: np.ndarray,
    orig_sr: int,
    target_sr: int = 16000,
) -> np.ndarray:
    """
    Resample audio to target sample rate.

    Simple linear interpolation - for production use scipy.signal.resample.
    """
    if orig_sr == target_sr:
        return audio

    # Calculate resampling ratio
    ratio = target_sr / orig_sr
    output_length = int(len(audio) * ratio)

    # Use numpy interpolation
    indices = np.linspace(0, len(audio) - 1, output_length)
    resampled = np.interp(indices, np.arange(len(audio)), audio)

    return resampled.astype(np.float32)


def normalize_audio(audio: np.ndarray, target_db: float = -20.0) -> np.ndarray:
    """
    Normalize audio to target dB level.

    Args:
        audio: Audio array
        target_db: Target RMS level in dB

    Returns:
        Normalized audio array
    """
    # Calculate current RMS
    rms = np.sqrt(np.mean(audio**2))
    if rms < 1e-10:
        return audio

    # Calculate current dB
    current_db = 20 * np.log10(rms)

    # Calculate gain
    gain = 10 ** ((target_db - current_db) / 20)

    # Apply gain with clipping
    return np.clip(audio * gain, -1.0, 1.0)
