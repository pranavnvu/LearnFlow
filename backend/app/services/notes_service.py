"""
AI Notes Generation service using LangChain and local Ollama (qwen3:8b).

Uses relevant document chunks from ChromaDB when available (so topic-specific
notes stay focused), falling back to extracted PDF text capped to fit comfortably
in the local model's context window.
"""

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

from app.services.pdf_service import extract_text_by_page
from app.services.rag_service import (
    OLLAMA_MODEL,
    get_llm,
    retrieve_relevant_chunks,
    strip_thinking_tags,
)

MAX_SOURCE_CHARS = 14000

FORMAT_LABELS = {
    "short_notes": "Short Notes",
    "detailed_notes": "Detailed Notes",
    "chapter_summary": "Chapter Summary",
    "important_points": "Important Points",
    "key_definitions": "Key Definitions",
    "exam_revision": "Exam-Oriented Revision Notes",
}

FORMAT_INSTRUCTIONS = {
    "short_notes": (
        "Create concise, high-signal short notes suitable for quick reading. "
        "Use short headings and crisp bullet points. Avoid long paragraphs."
    ),
    "detailed_notes": (
        "Create thorough, well-organized study notes explaining every major concept "
        "present in the source text. Use clear headings, sub-points, and examples "
        "where they appear in the source."
    ),
    "chapter_summary": (
        "Write a structured chapter summary with an overview paragraph followed by "
        "section-wise key takeaways covering the main ideas in logical order."
    ),
    "important_points": (
        "Extract the most important points, rules, comparisons, and takeaways as "
        "clear numbered or bulleted items grouped under relevant headings."
    ),
    "key_definitions": (
        "Extract all key terms and definitions found in the source text. "
        "Format each item as **Term**: clear definition (plus a brief note or example "
        "from the text if available)."
    ),
    "exam_revision": (
        "Create exam-oriented revision notes designed for last-minute preparation. "
        "Include: core concepts, key definitions, comparisons/differences, important "
        "formulas or rules (if present), and likely short-answer focus points."
    ),
}

NOTES_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            """You are LearnFlow, a skilled academic note-maker helping students study from their own PDFs.

Strict rules:
- Use ONLY information present in the provided source document content.
- Do NOT invent facts, statistics, or unrelated examples.
- If the requested topic is only lightly covered in the source, clearly state what IS covered instead of fabricating details.
- Format cleanly using Markdown headings (##), bullet points, numbered lists, and **bold** terms so notes are easy to scan and revise.
- Keep the tone clear, direct, and student-friendly.""",
        ),
        (
            "human",
            """Topic / Chapter: {topic}
Requested Format: {format_label}
Format Guidelines: {format_instructions}

Source document content:
{source_text}

Generate the notes now:""",
        ),
    ]
)


def build_note_title(topic: str, note_format: str) -> str:
    label = FORMAT_LABELS.get(note_format, "Study Notes")
    title = f"{topic} — {label}"
    return title[:200]


def _gather_source_text(
    file_path: str,
    topic: str,
    document_id: int,
    user_id: int,
) -> str:
    """
    Prefer topic-matched ChromaDB chunks (strictly filtered by user_id & document_id).
    Fall back to extracted PDF text if vector search is unavailable or empty.
    """
    try:
        chunks = retrieve_relevant_chunks(
            question=topic,
            document_id=document_id,
            user_id=user_id,
            k=6,
        )
        if chunks:
            parts = []
            total = 0
            for chunk in chunks:
                page = (chunk.metadata or {}).get("page", "?")
                block = f"[Page {page}]\n{chunk.page_content.strip()}"
                if total + len(block) > MAX_SOURCE_CHARS:
                    break
                parts.append(block)
                total += len(block)
            if parts:
                return "\n\n---\n\n".join(parts)
    except RuntimeError:
        # Gracefully fall back to direct PDF text extraction below.
        pass

    pages = extract_text_by_page(file_path)
    parts = []
    total = 0
    for page_entry in pages:
        block = f"[Page {page_entry['page']}]\n{page_entry['text']}"
        remaining = MAX_SOURCE_CHARS - total
        if remaining <= 0:
            break
        parts.append(block[:remaining])
        total += min(len(block), remaining)

    return "\n\n---\n\n".join(parts)


def generate_notes_from_document(
    file_path: str,
    document_id: int,
    user_id: int,
    topic: str,
    note_format: str,
) -> tuple[str, str]:
    """
    Generate structured study notes grounded in one PDF.
    Returns (note_title, note_content).
    """
    format_label = FORMAT_LABELS[note_format]
    format_instructions = FORMAT_INSTRUCTIONS[note_format]

    source_text = _gather_source_text(
        file_path=file_path,
        topic=topic,
        document_id=document_id,
        user_id=user_id,
    )
    if not source_text.strip():
        raise ValueError("No readable text could be loaded from the selected PDF.")

    try:
        chain = NOTES_PROMPT | get_llm() | StrOutputParser()
        raw_notes = chain.invoke(
            {
                "topic": topic,
                "format_label": format_label,
                "format_instructions": format_instructions,
                "source_text": source_text,
            }
        )
    except Exception as exc:
        raise RuntimeError(
            f"Could not generate notes with Ollama model '{OLLAMA_MODEL}'. "
            f"Make sure Ollama is running and run: ollama pull {OLLAMA_MODEL}"
        ) from exc

    content = strip_thinking_tags(raw_notes)
    if not content:
        raise RuntimeError("The model returned empty notes. Please try again.")

    title = build_note_title(topic, note_format)
    return title, content
