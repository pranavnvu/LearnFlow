"""
ChromaDB vector store setup and helpers for indexing and deleting document embeddings.
Uses local Ollama embeddings so everything runs privately on the user's machine.
"""

import os
from functools import lru_cache

import chromadb
from chromadb.config import Settings
from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_core.documents import Document as LangChainDocument
from langchain_ollama import OllamaEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

CHROMA_PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", "./chroma_db")
CHROMA_COLLECTION_NAME = "learnflow_documents"
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")


@lru_cache(maxsize=1)
def get_chroma_client() -> chromadb.PersistentClient:
    os.makedirs(CHROMA_PERSIST_DIR, exist_ok=True)
    return chromadb.PersistentClient(
        path=CHROMA_PERSIST_DIR,
        settings=Settings(anonymized_telemetry=False),
    )


@lru_cache(maxsize=1)
def get_embeddings() -> OllamaEmbeddings:
    return OllamaEmbeddings(
        model=OLLAMA_EMBED_MODEL,
        base_url=OLLAMA_BASE_URL,
    )


def get_vectorstore() -> Chroma:
    return Chroma(
        client=get_chroma_client(),
        collection_name=CHROMA_COLLECTION_NAME,
        embedding_function=get_embeddings(),
    )


def split_pages_into_chunks(
    pages: list[dict],
    document_id: int,
    user_id: int,
    filename: str,
) -> list[LangChainDocument]:
    """Split extracted PDF pages into overlapping chunks with ownership metadata."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=150,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks: list[LangChainDocument] = []
    chunk_index = 0

    for page_entry in pages:
        page_number = page_entry["page"]
        page_text = page_entry["text"]
        pieces = splitter.split_text(page_text)

        for piece in pieces:
            cleaned_piece = piece.strip()
            if not cleaned_piece:
                continue
            chunks.append(
                LangChainDocument(
                    page_content=cleaned_piece,
                    metadata={
                        "user_id": int(user_id),
                        "document_id": int(document_id),
                        "filename": filename,
                        "page": int(page_number),
                        "chunk_index": chunk_index,
                    },
                )
            )
            chunk_index += 1

    return chunks


def index_document_pages(
    pages: list[dict],
    document_id: int,
    user_id: int,
    filename: str,
) -> int:
    """Chunk pages, generate embeddings via Ollama, and store them in ChromaDB."""
    chunks = split_pages_into_chunks(
        pages=pages,
        document_id=document_id,
        user_id=user_id,
        filename=filename,
    )
    if not chunks:
        raise ValueError("No text chunks could be created from this PDF.")

    ids = [f"doc_{document_id}_chunk_{idx}" for idx in range(len(chunks))]

    try:
        vectorstore = get_vectorstore()
        vectorstore.add_documents(documents=chunks, ids=ids)
    except Exception as exc:
        raise RuntimeError(
            f"Could not generate embeddings with Ollama model '{OLLAMA_EMBED_MODEL}'. "
            f"Make sure Ollama is running and run: ollama pull {OLLAMA_EMBED_MODEL}"
        ) from exc

    return len(chunks)


def delete_document_vectors(document_id: int, user_id: int) -> None:
    """Delete all vectors belonging to a specific document and user."""
    client = get_chroma_client()
    try:
        collection = client.get_collection(name=CHROMA_COLLECTION_NAME)
    except Exception:
        # Collection does not exist yet (nothing indexed).
        return

    collection.delete(
        where={
            "$and": [
                {"document_id": int(document_id)},
                {"user_id": int(user_id)},
            ]
        }
    )
