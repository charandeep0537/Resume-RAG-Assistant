"""Documents API router — upload, list, delete, rename, re-index, preview, search."""
from typing import Optional

from fastapi import APIRouter, Depends, Form, Query, UploadFile, File, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.repositories.document_repo import DocumentRepository
from app.db.schemas import (
    DocumentResponse,
    DocumentUpdate,
    DocumentSearchResult,
    SuccessResponse,
)
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.services.document_service import DocumentService

router = APIRouter(prefix="/documents", tags=["Documents"])


def _get_service(db: AsyncSession = Depends(get_db)) -> DocumentService:
    return DocumentService(DocumentRepository(db))


@router.post("/upload", status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    doc_type: str = Form(default="resume"),
    name: Optional[str] = Form(default=None),
    description: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """
    Upload a PDF/DOCX/TXT document. Automatically extracts text,
    chunks, embeds, and indexes it in the user's ChromaDB vector store.
    """
    result = await svc.upload_document(
        user_id=current_user.id,
        file=file,
        doc_type=doc_type,
        name=name,
        description=description,
    )
    return {
        "document": DocumentResponse.model_validate(result["document"]),
        "chunk_count": result["chunk_count"],
        "duration_ms": result["duration_ms"],
    }


@router.get("", response_model=list[DocumentResponse])
@router.get("/", response_model=list[DocumentResponse])
async def list_documents(
    doc_type: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """List all documents for the current user, optionally filtered by type."""
    docs = await svc.get_user_documents(current_user.id, doc_type=doc_type)
    return [DocumentResponse.model_validate(d) for d in docs]


@router.get("/search", response_model=list[DocumentSearchResult])
async def search_documents(
    q: str = Query(min_length=1, description="Search query"),
    doc_type: Optional[str] = Query(default=None),
    top_k: int = Query(default=10, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """Semantic search across all uploaded documents."""
    results = await svc.search_documents(
        user_id=current_user.id,
        query=q,
        doc_type=doc_type,
        top_k=top_k,
    )
    return results


@router.get("/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    doc = await svc.get_document(current_user.id, doc_id)
    return DocumentResponse.model_validate(doc)


@router.get("/{doc_id}/preview")
async def preview_document(
    doc_id: str,
    max_chars: int = Query(default=3000, ge=100, le=20000),
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """Return a text preview of the document's extracted content."""
    doc = await svc.get_document(current_user.id, doc_id)
    text = (doc.raw_text or "")[:max_chars]
    return {
        "document_id": doc_id,
        "name": doc.name,
        "preview": text,
        "total_chars": len(doc.raw_text or ""),
        "truncated": len(doc.raw_text or "") > max_chars,
    }


@router.patch("/{doc_id}", response_model=DocumentResponse)
async def update_document(
    doc_id: str,
    body: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """Rename or update document description/type."""
    doc = await svc.update_document(current_user.id, doc_id, body)
    return DocumentResponse.model_validate(doc)


@router.post("/{doc_id}/reindex", status_code=200)
async def reindex_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """Re-run the ingest pipeline on an already-uploaded document."""
    result = await svc.reindex_document(current_user.id, doc_id)
    return {
        "document": DocumentResponse.model_validate(result["document"]),
        "chunk_count": result["chunk_count"],
        "duration_ms": result["duration_ms"],
    }


@router.delete("/{doc_id}", response_model=SuccessResponse)
async def delete_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    svc: DocumentService = Depends(_get_service),
):
    """Delete a document and remove it from the vector index."""
    await svc.delete_document(current_user.id, doc_id)
    return SuccessResponse(message="Document deleted successfully.")
