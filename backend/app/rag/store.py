"""
FAISS vector store — per-user FAISS indices stored on disk.
Each user gets their own index directory: {FAISS_INDEX_DIR}/{user_id}/

Supports:
- IndexFlatIP (exact, cosine similarity on normalized vectors)
- Thread-safe read access
- Persist / load from disk
"""
import os
import pickle
import threading
from typing import Optional

import faiss
import numpy as np

from app.core.config import settings
from app.core.logging import get_logger
from app.rag.embedder import Embedder

logger = get_logger(__name__)

# Module-level cache: user_id → (faiss.Index, list[dict])
_index_cache: dict[str, tuple[faiss.Index, list[dict]]] = {}
_cache_lock = threading.Lock()


def _user_index_dir(user_id: str) -> str:
    return os.path.join(settings.faiss_index_dir, user_id)


def _index_path(user_id: str) -> str:
    return os.path.join(_user_index_dir(user_id), "faiss.index")


def _chunks_path(user_id: str) -> str:
    return os.path.join(_user_index_dir(user_id), "chunks.pkl")


class VectorStore:
    """Per-user FAISS vector store with disk persistence."""

    def __init__(self, user_id: str, embedder: Optional[Embedder] = None):
        self.user_id = user_id
        self.embedder = embedder or Embedder()

    # -------------------------------------------------------------------------
    # Public API
    # -------------------------------------------------------------------------

    def add_chunks(self, chunks: list[dict]) -> int:
        """
        Embed and add chunks to the user's FAISS index.
        Returns total number of vectors in the index.
        """
        if not chunks:
            return self._get_total()

        texts = [c["text"] for c in chunks]
        embeddings = self.embedder.embed_texts(texts, show_progress=True)

        index, existing_chunks = self._load_or_create()
        index.add(embeddings)
        existing_chunks.extend(chunks)
        self._save(index, existing_chunks)

        total = index.ntotal
        logger.info(f"Added {len(chunks)} chunks for user={self.user_id}. Total={total}")
        return total

    def search(self, query: str, top_k: int = 5) -> list[dict]:
        """
        Search for the top_k most similar chunks.
        Returns list of chunk dicts with added 'score' key.
        """
        index, chunks = self._load_or_create()
        if index.ntotal == 0:
            return []

        query_vec = self.embedder.embed_query(query)
        k = min(top_k, index.ntotal)
        scores, indices = index.search(query_vec, k)

        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx == -1 or idx >= len(chunks):
                continue
            chunk = dict(chunks[idx])
            chunk["score"] = float(score)
            results.append(chunk)
        return results

    def delete_document_chunks(self, source: str) -> int:
        """Remove all chunks belonging to a document (by source filename)."""
        index, chunks = self._load_or_create()
        if not chunks:
            return 0

        keep_chunks = [c for c in chunks if c.get("source") != source]
        removed = len(chunks) - len(keep_chunks)
        if removed == 0:
            return 0

        # Rebuild index from scratch with remaining chunks
        new_index = faiss.IndexFlatIP(self.embedder.dimension)
        if keep_chunks:
            texts = [c["text"] for c in keep_chunks]
            embeddings = self.embedder.embed_texts(texts)
            new_index.add(embeddings)
        self._save(new_index, keep_chunks)
        logger.info(f"Removed {removed} chunks for source='{source}' user={self.user_id}")
        return removed

    def get_chunk_count(self) -> int:
        return self._get_total()

    def clear(self) -> None:
        """Delete all vectors for this user."""
        index = faiss.IndexFlatIP(self.embedder.dimension)
        self._save(index, [])
        with _cache_lock:
            _index_cache.pop(self.user_id, None)

    # -------------------------------------------------------------------------
    # Private helpers
    # -------------------------------------------------------------------------

    def _get_total(self) -> int:
        index, _ = self._load_or_create()
        return index.ntotal

    def _load_or_create(self) -> tuple[faiss.Index, list[dict]]:
        with _cache_lock:
            if self.user_id in _index_cache:
                return _index_cache[self.user_id]

        idx_path = _index_path(self.user_id)
        cks_path = _chunks_path(self.user_id)

        if os.path.exists(idx_path) and os.path.exists(cks_path):
            index = faiss.read_index(idx_path)
            with open(cks_path, "rb") as f:
                chunks = pickle.load(f)
        else:
            index = faiss.IndexFlatIP(self.embedder.dimension)
            chunks = []

        with _cache_lock:
            _index_cache[self.user_id] = (index, chunks)
        return index, chunks

    def _save(self, index: faiss.Index, chunks: list[dict]) -> None:
        os.makedirs(_user_index_dir(self.user_id), exist_ok=True)
        faiss.write_index(index, _index_path(self.user_id))
        with open(_chunks_path(self.user_id), "wb") as f:
            pickle.dump(chunks, f)
        with _cache_lock:
            _index_cache[self.user_id] = (index, chunks)
