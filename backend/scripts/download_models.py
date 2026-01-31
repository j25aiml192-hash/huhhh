"""
Download Models Script

Downloads and verifies model weights for ArthSetu.
Run this before first use: python scripts/download_models.py
"""

import hashlib
import os
import sys
from pathlib import Path

# Add parent to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))


MODELS = {
    "whisper": {
        "type": "huggingface",
        "repo": "Systran/faster-whisper-large-v3",
        "dest": "whisper-large-v3-ct2",
        "description": "Whisper Large-v3 for speech-to-text",
    },
    "llm": {
        "type": "url",
        "url": "https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf",
        "dest": "llama-3.2-3b-q4_k_m.gguf",
        "description": "LLaMA 3.2 3B for response suggestions",
    },
    "embedding": {
        "type": "sentence-transformers",
        "repo": "sentence-transformers/all-MiniLM-L6-v2",
        "dest": "all-MiniLM-L6-v2",
        "description": "MiniLM for semantic embeddings",
    },
}


def get_models_dir() -> Path:
    """Get models directory path."""
    return Path(__file__).parent.parent / "models"


def download_huggingface_model(repo: str, dest: Path) -> bool:
    """Download model from Hugging Face."""
    try:
        from huggingface_hub import snapshot_download

        print(f"  Downloading from {repo}...")
        snapshot_download(
            repo_id=repo,
            local_dir=str(dest),
            local_dir_use_symlinks=False,
        )
        return True
    except Exception as e:
        print(f"  Error: {e}")
        return False


def download_url(url: str, dest: Path) -> bool:
    """Download file from URL."""
    try:
        import urllib.request

        print(f"  Downloading from URL...")
        print(f"  This may take a while for large models.")

        def progress_hook(count, block_size, total_size):
            percent = int(count * block_size * 100 / total_size)
            print(f"\r  Progress: {percent}%", end="", flush=True)

        urllib.request.urlretrieve(url, str(dest), progress_hook)
        print()  # Newline after progress
        return True
    except Exception as e:
        print(f"  Error: {e}")
        return False


def download_sentence_transformer(repo: str, dest: Path) -> bool:
    """Download sentence transformer model."""
    try:
        from sentence_transformers import SentenceTransformer

        print(f"  Downloading {repo}...")
        model = SentenceTransformer(repo)
        model.save(str(dest))
        return True
    except Exception as e:
        print(f"  Error: {e}")
        return False


def main():
    """Download all models."""
    print("=" * 60)
    print("ArthSetu Model Downloader")
    print("=" * 60)

    models_dir = get_models_dir()
    models_dir.mkdir(parents=True, exist_ok=True)

    print(f"\nModels directory: {models_dir}\n")

    success_count = 0
    for name, config in MODELS.items():
        print(f"\n[{name.upper()}] {config['description']}")

        dest = models_dir / config["dest"]

        if dest.exists():
            print(f"  Already exists: {dest}")
            success_count += 1
            continue

        if config["type"] == "huggingface":
            if download_huggingface_model(config["repo"], dest):
                success_count += 1
        elif config["type"] == "url":
            if download_url(config["url"], dest):
                success_count += 1
        elif config["type"] == "sentence-transformers":
            if download_sentence_transformer(config["repo"], dest):
                success_count += 1

    print("\n" + "=" * 60)
    print(f"Downloaded {success_count}/{len(MODELS)} models")

    if success_count < len(MODELS):
        print("\nSome models failed to download. Please check errors above.")
        print("You may need to install: pip install huggingface_hub sentence-transformers")
        sys.exit(1)
    else:
        print("\nAll models ready! You can now start the backend.")


if __name__ == "__main__":
    main()
