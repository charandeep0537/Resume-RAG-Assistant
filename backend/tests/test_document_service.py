"""Unit tests for Document Service and magic byte validation."""
import pytest
from app.services.document_service import _validate_file_magic


def test_validate_file_magic():
    # PDF magic bytes
    pdf_bytes = b"%PDF-1.4 header text here"
    assert _validate_file_magic(pdf_bytes, ".pdf") is True

    # Invalid file content claiming to be PDF
    fake_pdf = b"NOT A PDF FILE CONTENT"
    assert _validate_file_magic(fake_pdf, ".pdf") is False

    # DOCX magic bytes (ZIP header)
    docx_bytes = b"PK\x03\x04\x14\x00\x06\x00"
    assert _validate_file_magic(docx_bytes, ".docx") is True

    # Plain text file — always allowed
    txt_bytes = b"Just plain text resume content"
    assert _validate_file_magic(txt_bytes, ".txt") is True
