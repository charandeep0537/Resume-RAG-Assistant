"""
Hybrid Retriever — Dense Vector Search + BM25 Lexical Search + Reciprocal Rank Fusion (RRF) + Cache.
"""
import re
import hashlib
import time
from typing import Dict, List, Optional

try:
    from rank_bm25 import BM25Okapi
except ImportError:
    BM25Okapi = None

from app.core.logging import get_logger
from app.rag.reranker import Reranker
from app.rag.vectorstores.base import BaseVectorStore
from app.rag.vectorstores.factory import get_vector_store

logger = get_logger(__name__)

# Query cache (LRU in-memory dict with TTL)
_QUERY_CACHE: Dict[str, tuple[float, List[Dict]]] = {}
CACHE_TTL_SECONDS = 300  # 5 minutes


def _tokenize(text: str) -> List[str]:
    return re.findall(r"\w+", text.lower())


def _hash_query(user_id: str, query: str, top_k: int) -> str:
    raw = f"{user_id}:{query.strip().lower()}:{top_k}"
    return hashlib.md5(raw.encode()).hexdigest()


class HybridRetriever:
    """
    Hybrid retriever combining Dense vector search with BM25 keyword search,
    followed by Cross-Encoder reranking and caching.
    """

    def __init__(self, user_id: str, vector_store: Optional[BaseVectorStore] = None):
        self.user_id = user_id
        self.store = vector_store or get_vector_store(user_id=user_id)
        self.reranker = Reranker()

    def retrieve(
        self,
        query: str,
        top_k: int = 5,
        candidate_k: int = 20,
        doc_types: Optional[List[str]] = None,
        use_cache: bool = True,
    ) -> List[Dict]:
        cache_key = _hash_query(self.user_id, query, top_k)
        now = time.time()

        # Check cache
        if use_cache and cache_key in _QUERY_CACHE:
            cached_time, cached_results = _QUERY_CACHE[cache_key]
            if now - cached_time < CACHE_TTL_SECONDS:
                logger.debug(f"Retriever cache hit for query: '{query[:30]}'")
                return cached_results

        # 1. Dense retrieval
        dense_results = self.store.search(query, top_k=candidate_k)
        if doc_types:
            dense_results = [r for r in dense_results if r.get("doc_type") in doc_types]

        if not dense_results:
            return []

        # 2. BM25 Lexical retrieval over candidate set
        bm25_results = self._bm25_rank(query, dense_results)

        # 3. Reciprocal Rank Fusion (RRF)
        fused_results = self._rrf_fusion(dense_results, bm25_results)

        # 4. Cross-Encoder Reranking down to top_k
        final_results = self.reranker.rerank(query, fused_results[:candidate_k], top_k=top_k)

        # Store in cache
        if use_cache:
            _QUERY_CACHE[cache_key] = (now, final_results)
            # Prune cache if too large
            if len(_QUERY_CACHE) > 500:
                for k in list(_QUERY_CACHE.keys())[:100]:
                    del _QUERY_CACHE[k]

        return final_results

    def _bm25_rank(self, query: str, chunks: List[Dict]) -> List[Dict]:
        if not BM25Okapi or not chunks:
            return chunks

        corpus = [_tokenize(c.get("text", "")) for c in chunks]
        bm25 = BM25Okapi(corpus)
        tokenized_query = _tokenize(query)
        bm25_scores = bm25.get_scores(tokenized_query)

        scored_chunks = []
        for chunk, score in zip(chunks, bm25_scores):
            c = dict(chunk)
            c["bm25_score"] = float(score)
            scored_chunks.append(c)

        return sorted(scored_chunks, key=lambda x: x.get("bm25_score", 0.0), reverse=True)

    def _rrf_fusion(
        self,
        dense_list: List[Dict],
        bm25_list: List[Dict],
        k: int = 60,
    ) -> List[Dict]:
        """Combine ranks using Reciprocal Rank Fusion: RRF_score = 1 / (k + rank)."""
        rrf_scores: Dict[str, float] = {}
        chunks_by_text: Dict[str, Dict] = {}

        # Dense ranks
        for rank, chunk in enumerate(dense_list):
            txt = chunk.get("text", "")
            chunks_by_text[txt] = chunk
            rrf_scores[txt] = rrf_scores.get(txt, 0.0) + (1.0 / (k + rank + 1))

        # BM25 ranks
        for rank, chunk in enumerate(bm25_list):
            txt = chunk.get("text", "")
            chunks_by_text[txt] = chunk
            rrf_scores[txt] = rrf_scores.get(txt, 0.0) + (1.0 / (k + rank + 1))

        fused = []
        for txt, score in sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True):
            chunk = dict(chunks_by_text[txt])
            chunk["rrf_score"] = score
            fused.append(chunk)

        return fused
