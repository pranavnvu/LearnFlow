"""
RAG chat API routes: ask questions and inspect conversation history.
Every endpoint requires authentication and verifies document/conversation ownership.
"""

import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ChatConversation, ChatMessage, Document, User
from app.schemas import (
    ChatAskRequest,
    ChatAskResponse,
    ChatConversationDetail,
    ChatConversationSummary,
    ChatMessageResponse,
    SourceReference,
)
from app.services.rag_service import answer_question_from_document

router = APIRouter(prefix="/chat", tags=["AI Chat"])


def _parse_sources(sources_json: str | None) -> list[SourceReference]:
    if not sources_json:
        return []
    try:
        raw = json.loads(sources_json)
        if not isinstance(raw, list):
            return []
        return [SourceReference(**item) for item in raw]
    except Exception:
        return []


def _to_message_response(message: ChatMessage) -> ChatMessageResponse:
    return ChatMessageResponse(
        id=message.id,
        conversation_id=message.conversation_id,
        role=message.role,
        content=message.content,
        sources=_parse_sources(message.sources_json),
        created_at=message.created_at,
    )


def _make_conversation_title(question: str, max_chars: int = 60) -> str:
    cleaned = " ".join(question.split())
    if len(cleaned) <= max_chars:
        return cleaned
    return f"{cleaned[:max_chars].rsplit(' ', 1)[0]}..."


@router.post("/ask", response_model=ChatAskResponse)
def ask_question(
    payload: ChatAskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Verify the student owns the selected document.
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

    # 2. Load existing conversation (if provided) and verify ownership + document match.
    conversation: ChatConversation | None = None
    recent_messages: list[ChatMessage] = []

    if payload.conversation_id is not None:
        conversation = (
            db.query(ChatConversation)
            .filter(
                ChatConversation.id == payload.conversation_id,
                ChatConversation.user_id == current_user.id,
                ChatConversation.document_id == document.id,
            )
            .first()
        )
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found for this document.",
            )
        # Take last 6 messages for concise follow-up context.
        recent_messages = list(conversation.messages[-6:])

    # 3. Generate the RAG response BEFORE writing new rows, so failures stay clean.
    try:
        answer_text, sources = answer_question_from_document(
            question=payload.question,
            document_id=document.id,
            user_id=current_user.id,
            recent_messages=recent_messages,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate an answer. Please try again.",
        ) from exc

    # 4. Persist conversation (if new) and both messages.
    if conversation is None:
        conversation = ChatConversation(
            user_id=current_user.id,
            document_id=document.id,
            title=_make_conversation_title(payload.question),
        )
        db.add(conversation)
        db.flush()

    user_message = ChatMessage(
        conversation_id=conversation.id,
        role="user",
        content=payload.question,
        sources_json=None,
    )
    assistant_message = ChatMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=answer_text,
        sources_json=json.dumps(sources) if sources else None,
    )
    db.add(user_message)
    db.add(assistant_message)
    db.commit()
    db.refresh(conversation)
    db.refresh(user_message)
    db.refresh(assistant_message)

    parsed_sources = [SourceReference(**src) for src in sources]

    return ChatAskResponse(
        conversation_id=conversation.id,
        conversation_title=conversation.title,
        document_id=document.id,
        user_message=_to_message_response(user_message),
        assistant_message=_to_message_response(assistant_message),
        sources=parsed_sources,
    )


@router.get("/conversations", response_model=list[ChatConversationSummary])
def list_conversations(
    document_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(ChatConversation).filter(
        ChatConversation.user_id == current_user.id
    )
    if document_id is not None:
        query = query.filter(ChatConversation.document_id == document_id)

    conversations = query.order_by(ChatConversation.created_at.desc(), ChatConversation.id.desc()).all()

    return [
        ChatConversationSummary(
            id=conv.id,
            document_id=conv.document_id,
            document_filename=conv.document.filename if conv.document else None,
            title=conv.title,
            created_at=conv.created_at,
        )
        for conv in conversations
    ]


@router.get("/conversations/{conversation_id}", response_model=ChatConversationDetail)
def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = (
        db.query(ChatConversation)
        .filter(
            ChatConversation.id == conversation_id,
            ChatConversation.user_id == current_user.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    return ChatConversationDetail(
        id=conversation.id,
        document_id=conversation.document_id,
        document_filename=conversation.document.filename if conversation.document else None,
        title=conversation.title,
        created_at=conversation.created_at,
        messages=[_to_message_response(msg) for msg in conversation.messages],
    )
