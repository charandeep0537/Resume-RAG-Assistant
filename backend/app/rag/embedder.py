"""
Embedder — wraps sentence-transformers with lazy loading and caching.
Supports multiple embedding models configurable via settings.EMBEDDING_MODEL.

Supported models:
  all-MiniLM-L6-v2      → dim 384, fast, lightweight
  BAAI/bge-base-en-v1.5 → dim 768, better quality
  intfloat/e5-base-v2   → dim 768, good for retrieval
  nomic-ai/nomic-embed-text-v1 → dim 768, long context
"""
from functools import lru_cache
from typing import Optional

import numpy as np
from sentence_transformers import SentenceTransformer

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# Model → embedding dimension map (for validation)
MODEL_DIMS: dict[str, int] = {
    "all-MiniLM-L6-v2": 384,
    "BAAI/bge-base-en-v1.5": 768,
    "intfloat/e5-base-v2": 768,
    "nomic-ai/nomic-embed-text-v1": 768,
    "all-mpnet-base-v2": 768,
}


@lru_cache(maxsize=1)
def _load_model(model_name: str) -> SentenceTransformer:
    """Load and cache the embedding model (loaded once per process)."""
    logger.info(f"Loading embedding model: {model_name}")
    model = SentenceTransformer(model_name)
    logger.info(f"Embedding model loaded. Dimension: {model.get_sentence_embedding_dimension()}")
    return model


class Embedder:
    """
    Wrapper around SentenceTransformer that handles:
    - Lazy model loading
    - Batch encoding
    - Normalized embeddings for cosine similarity via inner product
    """

    def __init__(self, model_name: Optional[str] = None):
        self.model_name = model_name or settings.embedding_model

    @property
    def model(self) -> SentenceTransformer:
        return _load_model(self.model_name)

    @property
    def dimension(self) -> int:
        return self.model.get_sentence_embedding_dimension()

    def embed_texts(
        self, texts: list[str], batch_size: int = 64, show_progress: bool = False
    ) -> np.ndarray:
        """
        Encode texts and return L2-normalized float32 embeddings.
        Shape: (len(texts), dimension)
        """
        if not texts:
            return np.empty((0, self.dimension), dtype="float32")

        embeddings = self.model.encode(
            texts,
            batch_size=batch_size,
            show_progress_bar=show_progress,
            normalize_embeddings=True,  # cosine sim = inner product on normalized vecs
            convert_to_numpy=True,
        )
        return np.array(embeddings, dtype="float32")

    def embed_query(self, query: str) -> np.ndarray:
        """Encode a single query string. Returns shape (1, dimension)."""
        return self.embed_texts([query])
