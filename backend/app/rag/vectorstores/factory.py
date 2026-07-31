"""
VectorStore Factory — initializes configured VectorStore backend.
Supports: chroma (default), faiss.
"""
from typing import Optional

from app.core.config import settings
from app.core.logging import get_logger
from app.rag.embedder import Embedder
from app.rag.vectorstores.base import BaseVectorStore
from app.rag.vectorstores.chroma_store import ChromaVectorStore
from app.rag.vectorstores.faiss_store import FAISSVectorStore

logger = get_logger(__name__)


def get_vector_store(
    user_id: str,
    embedder: Optional[Embedder] = None,
    provider: Optional[str] = None,
) -> BaseVectorStore:
    target_provider = (provider or getattr(settings, "vector_store_provider", "chroma")).lower()

    if target_provider == "chroma":
        return ChromaVectorStore(user_id=user_id, embedder=embedder)
    elif target_provider == "faiss":
        return FAISSVectorStore(user_id=user_id, embedder=embedder)
    else:
        logger.warning(f"Unknown vectorstore provider '{target_provider}', defaulting to ChromaDB")
        return ChromaVectorStore(user_id=user_id, embedder=embedder)
