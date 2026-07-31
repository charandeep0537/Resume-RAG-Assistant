"""
RAG Chunker — splits documents into semantic, section-aware chunks.
Supports: section-aware chunking (default), recursive character splitting, sentence, paragraph.
"""
from typing import Dict, List, Literal, Optional

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import settings
from app.core.logging import get_logger
from app.rag.section_detector import SectionDetector

logger = get_logger(__name__)

ChunkStrategy = Literal["section", "recursive", "sentence", "paragraph"]


class Chunker:
    """
    Configurable smart text chunker supporting section-aware and character splitting.
    """

    def __init__(
        self,
        chunk_size: Optional[int] = None,
        chunk_overlap: Optional[int] = None,
        strategy: ChunkStrategy = "section",
    ):
        self.chunk_size = chunk_size or settings.chunk_size
        self.chunk_overlap = chunk_overlap or settings.chunk_overlap
        self.strategy = strategy
        self.section_detector = SectionDetector()

    def chunk(self, text: str, source: str = "unknown") -> List[Dict]:
        """
        Split text into section-aware chunks with enriched metadata.
        Returns list of dicts:
        {"text": str, "source": str, "section": str, "chunk_index": int}
        """
        text = self._clean(text)
        if not text.strip():
            return []

        chunks: List[Dict] = []
        if self.strategy == "section":
            chunks = self._section_chunk(text, source)
        else:
            pieces = self._recursive_split(text)
            chunks = [
                {
                    "text": piece,
                    "source": source,
                    "section": "General",
                    "chunk_index": i,
                }
                for i, piece in enumerate(pieces)
                if piece.strip()
            ]

        logger.info(f"Chunked '{source}' into {len(chunks)} chunks (strategy={self.strategy})")
        return chunks

    # -------------------------------------------------------------------------
    # Private helpers
    # -------------------------------------------------------------------------

    def _section_chunk(self, text: str, source: str) -> List[Dict]:
        """
        Chunk based on detected resume sections.
        If a section is larger than chunk_size, split recursively within that section.
        """
        parsed_sections = self.section_detector.parse_sections(text)
        chunks: List[Dict] = []
        chunk_idx = 0

        for sec in parsed_sections:
            sec_name = sec["section"]
            sec_content = sec["content"]

            if len(sec_content) <= self.chunk_size:
                chunks.append({
                    "text": f"[{sec_name}]\n{sec_content}",
                    "source": source,
                    "section": sec_name,
                    "chunk_index": chunk_idx,
                })
                chunk_idx += 1
            else:
                # Sub-split large section
                sub_pieces = self._recursive_split(sec_content)
                for piece in sub_pieces:
                    chunks.append({
                        "text": f"[{sec_name}]\n{piece}",
                        "source": source,
                        "section": sec_name,
                        "chunk_index": chunk_idx,
                    })
                    chunk_idx += 1

        return chunks

    def _clean(self, text: str) -> str:
        """Basic text cleaning: remove null bytes, normalize whitespace."""
        text = text.replace("\x00", "")
        import re
        text = re.sub(r"\r\n", "\n", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    def _recursive_split(self, text: str) -> List[str]:
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.chunk_size,
            chunk_overlap=self.chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""],
            length_function=len,
        )
        return splitter.split_text(text)
