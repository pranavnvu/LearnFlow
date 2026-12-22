"""
AI Notes API routes: generate, list, read, update, and delete study notes.
All endpoints require authentication and enforce strict user ownership.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Document, Note, User
from app.schemas import (
    MessageResponse,
    NoteGenerateRequest,
    NoteResponse,
    NoteUpdateRequest,
)
from app.services.notes_service import generate_notes_from_document

router = APIRouter(prefix="/notes", tags=["Notes"])


def _to_note_response(note: Note) -> NoteResponse:
    return NoteResponse(
        id=note.id,
        user_id=note.user_id,
        document_id=note.document_id,
        document_filename=note.document.filename if note.document else None,
        title=note.title,
        content=note.content,
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


@router.post(
    "/generate",
    response_model=NoteResponse,
    status_code=status.HTTP_201_CREATED,
)
def generate_note(
    payload: NoteGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = (
        db.query(Document)
        .filter(
            Document.id == payload.document_id,
            Document.user_id == current_user.id,
        )
        .first()
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected document not found.",
        )

    try:
        title, content = generate_notes_from_document(
            file_path=document.file_path,
            document_id=document.id,
            user_id=current_user.id,
            topic=payload.topic,
            note_format=payload.note_format,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate notes. Please try again.",
        ) from exc

    note = Note(
        user_id=current_user.id,
        document_id=document.id,
        title=title,
        content=content,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return _to_note_response(note)


@router.get("", response_model=list[NoteResponse])
def list_notes(
    document_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Note).filter(Note.user_id == current_user.id)
    if document_id is not None:
        query = query.filter(Note.document_id == document_id)

    notes = query.order_by(Note.updated_at.desc(), Note.id.desc()).all()
    return [_to_note_response(note) for note in notes]


@router.get("/{note_id}", response_model=NoteResponse)
def get_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = (
        db.query(Note)
        .filter(Note.id == note_id, Note.user_id == current_user.id)
        .first()
    )
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Note not found.",
        )
    return _to_note_response(note)


@router.put("/{note_id}", response_model=NoteResponse)
def update_note(
    note_id: int,
    payload: NoteUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = (
        db.query(Note)
        .filter(Note.id == note_id, Note.user_id == current_user.id)
        .first()
    )
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Note not found.",
        )

    if payload.title is not None:
        note.title = payload.title
    if payload.content is not None:
        note.content = payload.content

    db.commit()
    db.refresh(note)
    return _to_note_response(note)


@router.delete("/{note_id}", response_model=MessageResponse)
def delete_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = (
        db.query(Note)
        .filter(Note.id == note_id, Note.user_id == current_user.id)
        .first()
    )
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Note not found.",
        )

    db.delete(note)
    db.commit()
    return MessageResponse(message="Note deleted successfully.")
