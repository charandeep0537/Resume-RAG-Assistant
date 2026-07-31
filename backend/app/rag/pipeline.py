"""
Full RAG pipeline: Multi-format Extraction (PyMuPDF, pdfplumber, pdfminer, docx, OCR fallback)
-> Section Detection -> Smart Chunking -> VectorStore Storage -> Hybrid Retrieval + CrossEncoder Reranking.
"""
import os
import time
from typing import List, Optional

import fitz  # PyMuPDF
from docx import Document as DocxDocument

from app.core.config import settings
from app.core.logging import get_logger
from app.rag.chunker import Chunker
from app.rag.embedder import Embedder
from app.rag.hybrid_retriever import HybridRetriever
from app.rag.vectorstores.base import BaseVectorStore
from app.rag.vectorstores.factory import get_vector_store

logger = get_logger(__name__)


# ---------------------------------------------------------------------------
# Text Extraction with PyMuPDF, pdfplumber, pdfminer, docx & OCR Fallback
# ---------------------------------------------------------------------------

def extract_text_from_pdf(file_path: str) -> str:
    """Extract text from PDF using PyMuPDF (fitz), with pdfplumber fallback."""
    text_pages = []

    # 1. Primary PyMuPDF
    try:
        doc = fitz.open(file_path)
        for page in doc:
            p_text = page.get_text("text")
            if p_text.strip():
                text_pages.append(p_text)
        doc.close()
    except Exception as e:
        logger.warning(f"PyMuPDF failed on {file_path}: {e}")

    # 2. Fallback to pdfplumber if text is empty/minimal
    full_text = "\n\n".join(text_pages).strip()
    if len(full_text) < 30:
        try:
            import pdfplumber
            with pdfplumber.open(file_path) as pdf:
                plumber_pages = [p.extract_text() for p in pdf.pages if p.extract_text()]
                if plumber_pages:
                    full_text = "\n\n".join(plumber_pages).strip()
        except ImportError:
            pass
        except Exception as e:
            logger.warning(f"pdfplumber failed on {file_path}: {e}")

    # 3. Fallback to pdfminer.six if still minimal
    if len(full_text) < 30:
        try:
            from pdfminer.high_level import extract_text as pdfminer_extract
            mined = pdfminer_extract(file_path)
            if mined.strip():
                full_text = mined.strip()
        except ImportError:
            pass
        except Exception as e:
            logger.warning(f"pdfminer.six failed on {file_path}: {e}")

    # 4. OCR Fallback for scanned PDFs
    if len(full_text) < 30:
        try:
            import pytesseract
            from PIL import Image
            doc = fitz.open(file_path)
            ocr_text = []
            for page in doc:
                pix = page.get_pixmap()
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                ocr_text.append(pytesseract.image_to_string(img))
            doc.close()
            if "".join(ocr_text).strip():
                full_text = "\n\n".join(ocr_text).strip()
        except BaseException as e:
            logger.warning(f"Tesseract OCR fallback skipped: {e}")

    return full_text


def extract_text_from_docx(file_path: str) -> str:
    """Extract text from Microsoft Word (.docx)."""
    doc = DocxDocument(file_path)
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]

    # Also extract table text
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                paragraphs.append(row_text)

    return "\n\n".join(paragraphs)


def extract_text_from_txt(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        return f.read()


def extract_text(file_path: str, mime_type: str = "application/pdf") -> str:
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf" or "pdf" in mime_type:
        return extract_text_from_pdf(file_path)
    elif ext in (".docx", ".doc") or "word" in mime_type:
        return extract_text_from_docx(file_path)
    elif ext == ".txt" or "text" in mime_type:
        return extract_text_from_txt(file_path)
    else:
        try:
            return extract_text_from_pdf(file_path)
        except Exception:
            return extract_text_from_txt(file_path)


# ---------------------------------------------------------------------------
# Ingest Pipeline
# ---------------------------------------------------------------------------

class IngestPipeline:
    def __init__(
        self,
        user_id: str,
        chunk_size: Optional[int] = None,
        chunk_overlap: Optional[int] = None,
        chunk_strategy: str = "section",
        embedding_model: Optional[str] = None,
        vector_store_provider: Optional[str] = None,
    ):
        self.user_id = user_id
        self.chunker = Chunker(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            strategy=chunk_strategy,
        )
        self.embedder = Embedder(model_name=embedding_model)
        self.store = get_vector_store(
            user_id=user_id,
            embedder=self.embedder,
            provider=vector_store_provider,
        )

    def ingest(
        self,
        file_path: str,
        doc_name: str,
        doc_type: str = "resume",
        mime_type: str = "application/pdf",
    ) -> dict:
        start = time.perf_counter()

        # 1. Extract text
        logger.info(f"Extracting text from: {file_path}")
        raw_text = extract_text(file_path, mime_type)
        if not raw_text.strip():
            raise ValueError(f"No text could be extracted from {file_path}")

        # 2. Section-aware Chunking
        source = f"{doc_type}:{doc_name}"
        chunks = self.chunker.chunk(raw_text, source=source)
        if not chunks:
            raise ValueError("Document produced no chunks after splitting.")

        for chunk in chunks:
            chunk["doc_type"] = doc_type
            chunk["doc_name"] = doc_name

        # 3. Store in VectorStore
        total_vectors = self.store.add_chunks(chunks)
        duration_ms = round((time.perf_counter() - start) * 1000, 2)

        return {
            "raw_text": raw_text,
            "chunk_count": len(chunks),
            "total_vectors": total_vectors,
            "duration_ms": duration_ms,
        }

    def delete_document(self, doc_name: str, doc_type: str) -> int:
        source = f"{doc_type}:{doc_name}"
        return self.store.delete_document_chunks(source)


# ---------------------------------------------------------------------------
# Semantic & Hybrid Retriever
# ---------------------------------------------------------------------------

class Retriever:
    def __init__(self, user_id: str, embedding_model: Optional[str] = None):
        self.user_id = user_id
        self.embedder = Embedder(model_name=embedding_model)
        self.store = get_vector_store(user_id=user_id, embedder=self.embedder)
        self.hybrid_retriever = HybridRetriever(user_id=user_id, vector_store=self.store)

    def retrieve(
        self,
        query: str,
        top_k: Optional[int] = None,
        doc_types: Optional[List[str]] = None,
        score_threshold: float = 0.0,
    ) -> List[dict]:
        k = top_k or settings.top_k
        results = self.hybrid_retriever.retrieve(
            query=query,
            top_k=k,
            candidate_k=max(20, k * 2),
            doc_types=doc_types,
        )
        if score_threshold > 0:
            results = [r for r in results if r.get("score", 0) >= score_threshold]

        return results[:k]
