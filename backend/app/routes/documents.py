"""
Document management API routes: upload, list, view metadata, and delete PDFs.
All endpoints require authentication and strictly enforce document ownership.
"""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Document, User
from app.schemas import DocumentResponse, MessageResponse
from app.services.pdf_service import (
    delete_pdf_file,
    extract_text_by_page,
    save_pdf_file,
    validate_and_read_pdf,
)
from app.vectorstore.chroma_db import delete_document_vectors, index_document_pages

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Validate PDF extension, size, and magic bytes.
    try:
        filename, file_bytes = validate_and_read_pdf(file)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    # 2. Save PDF to disk.
    file_path = save_pdf_file(user_id=current_user.id, file_bytes=file_bytes)

    # 3. Extract and clean text page by page with PyMuPDF.
    try:
        pages = extract_text_by_page(file_path)
    except ValueError as exc:
        delete_pdf_file(file_path)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    # 4. Create DB row (flush to obtain document.id before vector indexing).
    document = Document(
        user_id=current_user.id,
        filename=filename,
        file_path=file_path,
        file_size=len(file_bytes),
    )
    db.add(document)
    db.flush()

    # 5. Chunk, embed via Ollama, and store vectors in ChromaDB.
    try:
        index_document_pages(
            pages=pages,
            document_id=document.id,
            user_id=current_user.id,
            filename=document.filename,
        )
    except ValueError as exc:
        db.rollback()
        delete_pdf_file(file_path)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        db.rollback()
        delete_pdf_file(file_path)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        db.rollback()
        delete_pdf_file(file_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to index the PDF document. Please try again.",
        ) from exc

    # 6. Commit only after both file extraction and vector indexing succeed.
    db.commit()
    db.refresh(document)
    return document


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.uploaded_at.desc())
        .all()
    )


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = (
        db.query(Document)
        .filter(
            Document.id == document_id,
            Document.user_id == current_user.id,
        )
        .first()
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )
    return document


@router.delete("/{document_id}", response_model=MessageResponse)
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = (
        db.query(Document)
        .filter(
            Document.id == document_id,
            Document.user_id == current_user.id,
        )
        .first()
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    # Remove embeddings from ChromaDB first, then file on disk, then SQLite row.
    delete_document_vectors(document_id=document.id, user_id=current_user.id)
    delete_pdf_file(document.file_path)

    db.delete(document)
    db.commit()

    return MessageResponse(message="Document deleted successfully.")
