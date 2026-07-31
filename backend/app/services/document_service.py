"""
Document service — handles file upload, text extraction, indexing, re-index, rename, search.
"""
import os
import shutil
import uuid
import time
from typing import Optional

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings
from app.core.logging import get_logger
from app.db.repositories.document_repo import DocumentRepository
from app.db.schemas import DocumentUpdate, DocumentSearchResult
from app.rag.pipeline import IngestPipeline, Retriever

logger = get_logger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc", ".txt"}
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "text/plain",
}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB

# Magic bytes for file type validation
MAGIC_BYTES = {
    b"%PDF": ".pdf",
    b"PK\x03\x04": ".docx",   # ZIP-based (DOCX, XLSX, PPTX)
    b"\xd0\xcf\x11\xe0": ".doc",  # Compound Document (old .doc)
}


def _validate_file_magic(content: bytes, ext: str) -> bool:
    """Validate file content matches declared extension using magic bytes."""
    if ext == ".txt":
        return True  # text files — no magic bytes to check
    for magic, expected_ext in MAGIC_BYTES.items():
        if content.startswith(magic):
            # DOCX and DOC share different magic bytes so check broadly
            if ext in (".docx", ".doc") and expected_ext in (".docx", ".doc"):
                return True
            return ext == expected_ext
    return False  # unknown format — reject


class DocumentService:
    def __init__(self, doc_repo: DocumentRepository):
        self.doc_repo = doc_repo

    async def upload_document(
        self,
        user_id: str,
        file: UploadFile,
        doc_type: str = "resume",
        name: Optional[str] = None,
        description: Optional[str] = None,
    ) -> dict:
        """
        Handle file upload:
        1. Validate file extension, size, and magic bytes
        2. Save to disk
        3. Create DB record
        4. Run ingest pipeline (extract + chunk + embed + store)
        5. Update DB status
        """
        ext = os.path.splitext(file.filename or "")[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                f"File type '{ext}' not supported. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
            )

        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File too large. Maximum 10MB.")

        if not content.strip():
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Empty file uploaded.")

        # Validate magic bytes
        if not _validate_file_magic(content, ext):
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "File content does not match its extension. Please upload a valid file.",
            )

        # Save to disk
        os.makedirs(settings.documents_dir, exist_ok=True)
        file_id = str(uuid.uuid4())
        safe_filename = f"{user_id}_{file_id}{ext}"
        file_path = os.path.join(settings.documents_dir, safe_filename)
        with open(file_path, "wb") as f:
            f.write(content)

        doc_name = (name or os.path.splitext(file.filename or "document")[0])[:255]

        # Create DB record
        doc = await self.doc_repo.create(
            user_id=user_id,
            name=doc_name,
            original_filename=(file.filename or "document")[:255],
            file_path=file_path,
            file_size=len(content),
            mime_type=file.content_type or "application/octet-stream",
            doc_type=doc_type,
            description=description,
        )

        # Run ingest pipeline
        try:
            await self.doc_repo.update_status(doc.id, "processing")
            t0 = time.perf_counter()
            pipeline = IngestPipeline(user_id=user_id)
            result = pipeline.ingest(file_path, doc_name, doc_type, file.content_type or "")

            chunk_count = result.get("chunk_count", 0)
            raw_text = result.get("raw_text", "")
            duration_ms = round((time.perf_counter() - t0) * 1000, 2)

            await self.doc_repo.update_status(doc.id, "indexed", chunk_count=chunk_count)
            await self.doc_repo.update_raw_text(doc.id, raw_text[:50000])
            await self.doc_repo.get_by_id(doc.id)  # refresh

            logger.info(f"Document '{doc_name}' indexed for user={user_id}: {chunk_count} chunks in {duration_ms}ms")
            return {"document": doc, "chunk_count": chunk_count, "duration_ms": duration_ms}

        except Exception as e:
            logger.error(f"Ingest failed for doc={doc.id}: {e}")
            await self.doc_repo.update_status(doc.id, "failed", error_message=str(e)[:500])
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Failed to process document: {str(e)}")

    async def get_document(self, user_id: str, doc_id: str):
        doc = await self.doc_repo.get_by_id(doc_id)
        if not doc:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")
        if doc.user_id != user_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Access denied.")
        return doc

    async def get_user_documents(self, user_id: str, doc_type: Optional[str] = None) -> list:
        return await self.doc_repo.get_by_user(user_id, doc_type=doc_type)

    async def update_document(self, user_id: str, doc_id: str, body: DocumentUpdate):
        doc = await self.get_document(user_id, doc_id)
        updates = body.model_dump(exclude_unset=True)
        if updates:
            await self.doc_repo.update(doc_id, **updates)
        # Reload
        return await self.doc_repo.get_by_id(doc_id)

    async def reindex_document(self, user_id: str, doc_id: str) -> dict:
        """Re-run the ingest pipeline on an already-saved file."""
        doc = await self.get_document(user_id, doc_id)

        if not doc.file_path or not os.path.exists(doc.file_path):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Original file not found on disk.")

        try:
            await self.doc_repo.update_status(doc_id, "processing")
            t0 = time.perf_counter()
            pipeline = IngestPipeline(user_id=user_id)
            result = pipeline.ingest(doc.file_path, doc.name, doc.doc_type, doc.mime_type or "")

            chunk_count = result.get("chunk_count", 0)
            raw_text = result.get("raw_text", "")
            duration_ms = round((time.perf_counter() - t0) * 1000, 2)

            await self.doc_repo.update_status(doc_id, "indexed", chunk_count=chunk_count)
            await self.doc_repo.update_raw_text(doc_id, raw_text[:50000])

            refreshed = await self.doc_repo.get_by_id(doc_id)
            logger.info(f"Document '{doc.name}' re-indexed: {chunk_count} chunks in {duration_ms}ms")
            return {"document": refreshed, "chunk_count": chunk_count, "duration_ms": duration_ms}

        except Exception as e:
            logger.error(f"Re-index failed for doc={doc_id}: {e}")
            await self.doc_repo.update_status(doc_id, "failed", error_message=str(e)[:500])
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Re-index failed: {str(e)}")

    async def delete_document(self, user_id: str, doc_id: str) -> None:
        doc = await self.get_document(user_id, doc_id)

        # Remove from vector index
        try:
            pipeline = IngestPipeline(user_id=user_id)
            pipeline.delete_document(doc.name, doc.doc_type)
        except Exception as e:
            logger.warning(f"Failed to remove doc from vector index: {e}")

        # Remove file from disk
        if doc.file_path and os.path.exists(doc.file_path):
            os.remove(doc.file_path)

        await self.doc_repo.delete(doc_id)

    async def search_documents(
        self,
        user_id: str,
        query: str,
        doc_type: Optional[str] = None,
        top_k: int = 10,
    ) -> list[dict]:
        """Semantic search across indexed documents using vector retrieval."""
        try:
            retriever = Retriever(user_id=user_id)
            chunks = retriever.retrieve(query, top_k=top_k)
        except Exception as e:
            logger.warning(f"Search failed: {e}")
            return []

        results = []
        for chunk in chunks:
            # Filter by doc_type if specified
            if doc_type and chunk.get("doc_type") != doc_type:
                continue
            results.append({
                "document_id": chunk.get("source", ""),
                "document_name": chunk.get("doc_name", chunk.get("source", "")),
                "doc_type": chunk.get("doc_type", ""),
                "section": chunk.get("section", "General"),
                "text": chunk.get("text", "")[:500],
                "score": round(float(chunk.get("score", 0.0)), 4),
            })

        return results[:top_k]
