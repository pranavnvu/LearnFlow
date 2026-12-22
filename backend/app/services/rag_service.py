"""
RAG (Retrieval-Augmented Generation) service using LangChain, ChromaDB, and local Ollama.

Pipeline:
1. Convert the student's question into an embedding and search ChromaDB.
2. Strictly filter chunks by BOTH document_id and user_id.
3. Pass retrieved chunks + recent conversation turns + question to qwen3:8b.
4. Strip any <think>...</think> blocks emitted by Qwen 3 so answers stay concise.
5. Return the answer and source references (page numbers + excerpts).
"""

import os
import re
from functools import lru_cache

from dotenv import load_dotenv
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_ollama import ChatOllama

from app.vectorstore.chroma_db import get_vectorstore

load_dotenv()

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:8b")

SYSTEM_PROMPT = """You are LearnFlow, a helpful and precise academic study assistant.
Answer the student's question using ONLY the document excerpts provided below.

Rules:
- Base every factual claim strictly on the provided context.
- If the answer is not present in the context, state clearly: "I couldn't find this information in the selected document."
- Do not make up facts, examples, or page numbers that are not supported by the context.
- Write clearly and concisely using short paragraphs or bullet points when helpful.
- Use the recent conversation history only to resolve follow-up references (such as "explain that more simply")."""

RAG_PROMPT = ChatPromptTemplate.from_messages(
    [
        ("system", SYSTEM_PROMPT),
        (
            "human",
            """Document context:
{context}

Recent conversation:
{history}

Student question:
{question}

Answer:""",
        ),
    ]
)


@lru_cache(maxsize=1)
def get_llm() -> ChatOllama:
    return ChatOllama(
        model=OLLAMA_MODEL,
        base_url=OLLAMA_BASE_URL,
        temperature=0.2,
    )


def strip_thinking_tags(text: str) -> str:
    """Remove <think>...</think> reasoning blocks emitted by Qwen 3 models."""
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    return cleaned.strip()


def truncate_excerpt(text: str, max_chars: int = 240) -> str:
    normalized = re.sub(r"\s+", " ", text).strip()
    if len(normalized) <= max_chars:
        return normalized
    clipped = normalized[:max_chars].rsplit(" ", 1)[0]
    return f"{clipped}..."


def retrieve_relevant_chunks(
    question: str,
    document_id: int,
    user_id: int,
    k: int = 4,
) -> list:
    """Search ChromaDB strictly within one student's selected document."""
    try:
        vectorstore = get_vectorstore()
        return vectorstore.similarity_search(
            query=question,
            k=k,
            filter={
                "$and": [
                    {"document_id": int(document_id)},
                    {"user_id": int(user_id)},
                ]
            },
        )
    except Exception as exc:
        raise RuntimeError(
            "Could not search document embeddings. Make sure Ollama is running "
            "and your embedding model is available."
        ) from exc


def build_sources(chunks: list) -> list[dict]:
    sources: list[dict] = []
    seen = set()

    for chunk in chunks:
        metadata = getattr(chunk, "metadata", {}) or {}
        page = int(metadata.get("page", 0))
        filename = str(metadata.get("filename", "Document"))
        excerpt = truncate_excerpt(getattr(chunk, "page_content", ""))
        key = (page, excerpt[:80])
        if excerpt and key not in seen:
            seen.add(key)
            sources.append(
                {
                    "page": page,
                    "filename": filename,
                    "excerpt": excerpt,
                }
            )

    return sources


def build_context(chunks: list) -> str:
    blocks = []
    for index, chunk in enumerate(chunks, start=1):
        metadata = getattr(chunk, "metadata", {}) or {}
        page = metadata.get("page", "?")
        content = getattr(chunk, "page_content", "").strip()
        blocks.append(f"[Source {index} — Page {page}]\n{content}")
    return "\n\n---\n\n".join(blocks)


def format_history(recent_messages: list | None) -> str:
    if not recent_messages:
        return "None"
    lines = []
    for msg in recent_messages:
        label = "Student" if msg.role == "user" else "Assistant"
        lines.append(f"{label}: {msg.content}")
    return "\n".join(lines)


def answer_question_from_document(
    question: str,
    document_id: int,
    user_id: int,
    recent_messages: list | None = None,
) -> tuple[str, list[dict]]:
    """
    Run the full RAG pipeline for one student question against one document.
    Returns (answer_text, sources_list).
    """
    chunks = retrieve_relevant_chunks(
        question=question,
        document_id=document_id,
        user_id=user_id,
        k=4,
    )

    if not chunks:
        return (
            "I couldn't find relevant content in the selected document to answer that question.",
            [],
        )

    sources = build_sources(chunks)
    context = build_context(chunks)
    history_text = format_history(recent_messages)

    try:
        chain = RAG_PROMPT | get_llm() | StrOutputParser()
        raw_answer = chain.invoke(
            {
                "context": context,
                "history": history_text,
                "question": question,
            }
        )
    except Exception as exc:
        raise RuntimeError(
            f"Could not generate an answer with Ollama model '{OLLAMA_MODEL}'. "
            f"Make sure Ollama is running and run: ollama pull {OLLAMA_MODEL}"
        ) from exc

    cleaned_answer = strip_thinking_tags(raw_answer)
    if not cleaned_answer:
        cleaned_answer = (
            "I couldn't find this information in the selected document."
        )

    return cleaned_answer, sources
