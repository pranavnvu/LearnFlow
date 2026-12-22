"""
PDF validation, safe file storage, and text extraction using PyMuPDF.
"""

import os
import re
import uuid
from pathlib import Path

import fitz  # PyMuPDF
from dotenv import load_dotenv
from fastapi import UploadFile

load_dotenv()

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "20"))
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

PDF_MAGIC_BYTES = b"%PDF-"


def sanitize_filename(raw_filename: str | None) -> str:
    """Return a safe display filename without directory paths."""
    if not raw_filename:
        return "document.pdf"
    base_name = Path(raw_filename).name.strip()
    cleaned = re.sub(r"[^\w.\- ()]", "_", base_name)
    return cleaned[:255] if cleaned else "document.pdf"


def validate_and_read_pdf(upload: UploadFile) -> tuple[str, bytes]:
    """
    Validate file extension, non-empty size, max size, and PDF magic bytes.
    Returns (sanitized_filename, raw_bytes).
    """
    filename = sanitize_filename(upload.filename)

    if not filename.lower().endswith(".pdf"):
        raise ValueError("Only PDF files (.pdf) are allowed.")

    allowed_mime_types = {"application/pdf", "application/octet-stream", ""}
    content_type = (upload.content_type or "").lower()
    if content_type not in allowed_mime_types:
        raise ValueError("Invalid file type. Please upload a valid PDF document.")

    file_bytes = upload.file.read(MAX_FILE_SIZE_BYTES + 1)

    if not file_bytes:
        raise ValueError("The uploaded PDF file is empty.")

    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise ValueError(
            f"File exceeds the maximum allowed size of {MAX_FILE_SIZE_MB} MB."
        )

    if not file_bytes.startswith(PDF_MAGIC_BYTES):
        raise ValueError(
            "The uploaded file does not appear to be a valid PDF document."
        )

    return filename, file_bytes


def save_pdf_file(user_id: int, file_bytes: bytes) -> str:
    """Persist PDF bytes under UPLOAD_DIR with a unique filename and return its path."""
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stored_name = f"user_{user_id}_{uuid.uuid4().hex}.pdf"
    file_path = UPLOAD_DIR / stored_name
    file_path.write_bytes(file_bytes)
    return str(file_path)


def delete_pdf_file(file_path: str) -> None:
    """Remove a PDF file from disk if it exists."""
    try:
        path = Path(file_path)
        if path.is_file():
            path.unlink()
    except OSError:
        # Avoid failing document deletion if the file was already removed manually.
        pass


def clean_extracted_text(text: str) -> str:
    """Normalize whitespace and blank lines while keeping paragraph breaks readable."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_text_by_page(file_path: str) -> list[dict]:
    """
    Extract cleaned text page by page from a PDF using PyMuPDF.
    Returns a list of {"page": int, "text": str} entries for non-empty pages.
    """
    try:
        doc = fitz.open(file_path)
    except Exception as exc:
        raise ValueError("Could not open the PDF file. It may be corrupted.") from exc

    pages: list[dict] = []
    try:
        if doc.is_encrypted:
            raise ValueError(
                "This PDF is password-protected. Please upload an unlocked PDF."
            )

        for page_index, page in enumerate(doc, start=1):
            raw_text = page.get_text("text") or ""
            cleaned = clean_extracted_text(raw_text)
            if cleaned:
                pages.append({"page": page_index, "text": cleaned})
    finally:
        doc.close()

    if not pages:
        raise ValueError(
            "No readable text was found in this PDF. Scanned or image-only PDFs are not supported yet."
        )

    return pages
