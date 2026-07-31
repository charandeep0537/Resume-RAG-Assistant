"""
FAISS Vector Store wrapper implementing BaseVectorStore.
"""
from typing import Dict, List, Optional

from app.rag.embedder import Embedder
from app.rag.store import VectorStore as LegacyFAISSStore
from app.rag.vectorstores.base import BaseVectorStore


class FAISSVectorStore(BaseVectorStore):
    def __init__(self, user_id: str, embedder: Optional[Embedder] = None):
        self.legacy_store = LegacyFAISSStore(user_id=user_id, embedder=embedder)

    def add_chunks(self, chunks: List[Dict]) -> int:
        return self.legacy_store.add_chunks(chunks)

    def search(self, query: str, top_k: int = 5) -> List[Dict]:
        return self.legacy_store.search(query, top_k=top_k)

    def delete_document_chunks(self, source: str) -> int:
        return self.legacy_store.delete_document_chunks(source)

    def get_chunk_count(self) -> int:
        return self.legacy_store.get_chunk_count()

    def clear(self) -> None:
        self.legacy_store.clear()
