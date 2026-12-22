"""
Entry point for the LearnFlow FastAPI backend.
"""

import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401 - ensures ORM models are registered on Base
from app.database import Base, engine
from app.routes.auth import router as auth_router
from app.routes.chat import router as chat_router
from app.routes.documents import router as documents_router
from app.routes.notes import router as notes_router

load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="LearnFlow API",
    description="Backend API for LearnFlow — AI-Powered Learning Platform",
    version="1.0.0",
)

raw_origins = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(chat_router)
app.include_router(notes_router)


@app.get("/", tags=["System"])
def root():
    return {
        "name": "LearnFlow API",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "llm_provider": "ollama",
        "llm_model": os.getenv("OLLAMA_MODEL", "qwen3:8b"),
        "embed_model": os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text"),
    }
