"""
ChromaDB Vector Store Implementation.
Stores per-user collections under data/chroma/{user_id}.
"""
import os
from typing import Dict, List, Optional

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.core.config import settings
from app.core.logging import get_logger
from app.rag.embedder import Embedder
from app.rag.vectorstores.base import BaseVectorStore

logger = get_logger(__name__)


class ChromaVectorStore(BaseVectorStore):
    def __init__(self, user_id: str, embedder: Optional[Embedder] = None):
        self.user_id = user_id
        self.embedder = embedder or Embedder()
        self.db_dir = os.path.join("data", "chroma", user_id)
        os.makedirs(self.db_dir, exist_ok=True)

        self.client = chromadb.PersistentClient(
            path=self.db_dir,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self.collection = self.client.get_or_create_collection(
            name=f"resume_rag_{user_id.replace('-', '_')}",
            metadata={"hnsw:space": "cosine"},
        )

    def add_chunks(self, chunks: List[Dict]) -> int:
        if not chunks:
            return self.get_chunk_count()

        texts = [c["text"] for c in chunks]
        embeddings = self.embedder.embed_texts(texts).tolist()

        import uuid
        ids = [
            f"chunk_{str(c.get('doc_name', 'doc')).replace(' ', '_')}_{c.get('chunk_index', i)}_{uuid.uuid4().hex[:6]}"
            for i, c in enumerate(chunks)
        ]
        metadatas = [
            {
                "source": str(c.get("source", "unknown")),
                "section": str(c.get("section", "General")),
                "doc_type": str(c.get("doc_type", "resume")),
                "doc_name": str(c.get("doc_name", "unknown")),
                "chunk_index": int(c.get("chunk_index", 0)),
            }
            for c in chunks
        ]

        self.collection.upsert(
            ids=ids,
            documents=texts,
            embeddings=embeddings,
            metadatas=metadatas,
        )
        logger.info(f"Added {len(chunks)} chunks to ChromaDB for user={self.user_id}")
        return self.get_chunk_count()

    def search(self, query: str, top_k: int = 5) -> List[Dict]:
        total = self.get_chunk_count()
        if total == 0:
            return []

        query_vec = self.embedder.embed_query(query).tolist()
        k = min(top_k, total)

        results = self.collection.query(
            query_embeddings=query_vec,
            n_results=k,
            include=["documents", "metadatas", "distances"],
        )

        output: List[Dict] = []
        if results and results.get("documents"):
            docs = results["documents"][0]
            metas = results["metadatas"][0]
            dists = results["distances"][0]

            for doc, meta, dist in zip(docs, metas, dists):
                # Cosine distance to similarity score
                similarity = max(0.0, 1.0 - float(dist))
                chunk = dict(meta)
                chunk["text"] = doc
                chunk["score"] = similarity
                output.append(chunk)

        return output

    def delete_document_chunks(self, source: str) -> int:
        existing = self.collection.get(where={"source": source})
        if not existing or not existing.get("ids"):
            return 0

        ids_to_delete = existing["ids"]
        self.collection.delete(ids=ids_to_delete)
        logger.info(f"Deleted {len(ids_to_delete)} chunks from ChromaDB for source='{source}'")
        return len(ids_to_delete)

    def get_chunk_count(self) -> int:
        return self.collection.count()

    def clear(self) -> None:
        self.client.delete_collection(self.collection.name)
        self.collection = self.client.get_or_create_collection(
            name=f"resume_rag_{self.user_id.replace('-', '_')}",
            metadata={"hnsw:space": "cosine"},
        )
