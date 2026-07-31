"""
Base VectorStore interface.
"""
from abc import ABC, abstractmethod
from typing import Dict, List, Optional


class BaseVectorStore(ABC):
    @abstractmethod
    def add_chunks(self, chunks: List[Dict]) -> int:
        """Add chunks to the vector store. Returns total vectors."""
        pass

    @abstractmethod
    def search(self, query: str, top_k: int = 5) -> List[Dict]:
        """Search for top_k similar chunks."""
        pass

    @abstractmethod
    def delete_document_chunks(self, source: str) -> int:
        """Delete chunks matching source."""
        pass

    @abstractmethod
    def get_chunk_count(self) -> int:
        """Return total chunks."""
        pass

    @abstractmethod
    def clear(self) -> None:
        """Clear all vectors for user."""
        pass
