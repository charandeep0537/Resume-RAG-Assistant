"""
CrossEncoder Reranker — reranks top retrieved chunks for higher precision.
Uses sentence-transformers CrossEncoder ('ms-marco-MiniLM-L-6-v2' or fallback).
"""
from typing import Dict, List

from app.core.logging import get_logger

logger = get_logger(__name__)

_cross_encoder_model = None


def _get_cross_encoder():
    global _cross_encoder_model
    if _cross_encoder_model is None:
        try:
            from sentence_transformers import CrossEncoder
            _cross_encoder_model = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
            logger.info("Loaded CrossEncoder model ms-marco-MiniLM-L-6-v2")
        except Exception as e:
            logger.warning(f"Could not load CrossEncoder model: {e}. Falling back to score sorting.")
            _cross_encoder_model = False
    return _cross_encoder_model


class Reranker:
    """Reranks candidate chunks based on sentence cross-encoding similarity to query."""

    def rerank(self, query: str, chunks: List[Dict], top_k: int = 5) -> List[Dict]:
        if not chunks:
            return []

        model = _get_cross_encoder()
        if not model:
            # Fallback: sort by existing score
            sorted_chunks = sorted(chunks, key=lambda c: c.get("score", 0.0), reverse=True)
            return sorted_chunks[:top_k]

        pairs = [[query, chunk.get("text", "")] for chunk in chunks]
        try:
            scores = model.predict(pairs)
            for chunk, score in zip(chunks, scores):
                chunk["rerank_score"] = float(score)
                # Compute confidence score percentage (0-100%)
                chunk["confidence"] = round(min(100.0, max(0.0, (float(score) + 10.0) / 20.0 * 100.0)), 1)

            sorted_chunks = sorted(chunks, key=lambda c: c.get("rerank_score", 0.0), reverse=True)
            return sorted_chunks[:top_k]
        except Exception as e:
            logger.error(f"Error during cross-encoder reranking: {e}")
            return sorted(chunks, key=lambda c: c.get("score", 0.0), reverse=True)[:top_k]
