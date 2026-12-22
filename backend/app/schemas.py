"""
Pydantic schemas for request validation and API responses.
Phase 2: Authentication schemas.
"""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters long.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return value.strip().lower()


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return value.strip().lower()


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class MessageResponse(BaseModel):
    message: str


class DocumentResponse(BaseModel):
    id: int
    user_id: int
    filename: str
    file_size: int
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SourceReference(BaseModel):
    page: int
    filename: str
    excerpt: str


class ChatAskRequest(BaseModel):
    document_id: int
    question: str = Field(..., min_length=1, max_length=2000)
    conversation_id: int | None = None

    @field_validator("question")
    @classmethod
    def strip_question(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Please enter a question.")
        return cleaned


class ChatMessageResponse(BaseModel):
    id: int
    conversation_id: int
    role: str
    content: str
    sources: list[SourceReference] = []
    created_at: datetime


class ChatConversationSummary(BaseModel):
    id: int
    document_id: int
    document_filename: str | None = None
    title: str
    created_at: datetime


class ChatConversationDetail(ChatConversationSummary):
    messages: list[ChatMessageResponse] = []


class ChatAskResponse(BaseModel):
    conversation_id: int
    conversation_title: str
    document_id: int
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
    sources: list[SourceReference] = []


NoteFormat = Literal[
    "short_notes",
    "detailed_notes",
    "chapter_summary",
    "important_points",
    "key_definitions",
    "exam_revision",
]


class NoteGenerateRequest(BaseModel):
    document_id: int
    topic: str = Field(..., min_length=2, max_length=200)
    note_format: NoteFormat = "short_notes"

    @field_validator("topic")
    @classmethod
    def strip_topic(cls, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Enter a topic or chapter name (at least 2 characters).")
        return cleaned


class NoteUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    content: str | None = Field(default=None, min_length=1)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Title must be at least 2 characters long.")
        return cleaned

    @field_validator("content")
    @classmethod
    def strip_content(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Note content cannot be empty.")
        return cleaned


class NoteResponse(BaseModel):
    id: int
    user_id: int
    document_id: int
    document_filename: str | None = None
    title: str
    content: str
    created_at: datetime
    updated_at: datetime



