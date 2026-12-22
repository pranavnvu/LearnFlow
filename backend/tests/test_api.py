"""
End-to-end backend API tests for LearnFlow using Python's built-in unittest.

Runs against an isolated temporary SQLite database and upload directory, with
LLM and embedding calls mocked so tests execute quickly offline without
touching learnflow.db, uploads/, or chroma_db/.

Run from backend/:
    venv/bin/python -m unittest discover -s tests -v
"""

import os
import shutil
import tempfile
import unittest
from unittest.mock import MagicMock, patch

# Configure isolated test paths BEFORE importing the FastAPI app.
_TEST_TMP_DIR = tempfile.mkdtemp(prefix="learnflow_test_")
_TEST_DB_PATH = os.path.join(_TEST_TMP_DIR, "test.db")
_TEST_UPLOAD_DIR = os.path.join(_TEST_TMP_DIR, "uploads")
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH}"
os.environ["UPLOAD_DIR"] = _TEST_UPLOAD_DIR
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-not-for-production")

import fitz  # PyMuPDF
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app
from app.services import pdf_service
from app.services.notes_service import FORMAT_LABELS, _gather_source_text
from app.services.rag_service import retrieve_relevant_chunks, strip_thinking_tags
from app.vectorstore.chroma_db import split_pages_into_chunks


def _build_pdf_bytes(text: str | None = None) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    if text:
        page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


class LearnFlowAPITests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Ensure pdf_service writes uploads into the temp directory.
        pdf_service.UPLOAD_DIR = pdf_service.Path(_TEST_UPLOAD_DIR)
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        engine.dispose()
        shutil.rmtree(_TEST_TMP_DIR, ignore_errors=True)

    def setUp(self):
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        if os.path.exists(_TEST_UPLOAD_DIR):
            shutil.rmtree(_TEST_UPLOAD_DIR)
        os.makedirs(_TEST_UPLOAD_DIR, exist_ok=True)

    def _register_and_get_headers(self, name: str, email: str) -> tuple[dict, dict]:
        resp = self.client.post(
            "/auth/register",
            json={"name": name, "email": email, "password": "password123"},
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()
        return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]

    def _upload_sample_pdf(self, headers: dict, filename: str = "Computer_Networks.pdf") -> dict:
        pdf_bytes = _build_pdf_bytes(
            "TCP is connection-oriented and provides reliable ordered delivery. "
            "UDP is connectionless and has lower overhead."
        )
        with patch("app.routes.documents.index_document_pages", return_value=1):
            resp = self.client.post(
                "/documents/upload",
                headers=headers,
                files={"file": (filename, pdf_bytes, "application/pdf")},
            )
        self.assertEqual(resp.status_code, 201, resp.text)
        return resp.json()

    def test_system_endpoints(self):
        self.assertEqual(self.client.get("/").status_code, 200)
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

    def test_auth_lifecycle_and_validation(self):
        headers, user = self._register_and_get_headers("Alice", "Alice@Example.com")
        self.assertEqual(user["email"], "alice@example.com")
        self.assertNotIn("password_hash", user)

        # Duplicate email rejected
        dup = self.client.post(
            "/auth/register",
            json={"name": "Alice 2", "email": "alice@example.com", "password": "password123"},
        )
        self.assertEqual(dup.status_code, 409)

        # Short password rejected
        short = self.client.post(
            "/auth/register",
            json={"name": "Short", "email": "short@example.com", "password": "123"},
        )
        self.assertEqual(short.status_code, 422)

        # Wrong password returns generic 401
        bad = self.client.post(
            "/auth/login",
            json={"email": "alice@example.com", "password": "wrongpassword"},
        )
        self.assertEqual(bad.status_code, 401)
        self.assertEqual(bad.json()["detail"], "Invalid email or password.")

        # Valid login + /auth/me + logout
        ok = self.client.post(
            "/auth/login",
            json={"email": "ALICE@example.com", "password": "password123"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(self.client.get("/auth/me").status_code, 401)
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 200)
        self.assertEqual(self.client.post("/auth/logout", headers=headers).status_code, 200)

    def test_pdf_validation_and_chunk_metadata(self):
        headers, user = self._register_and_get_headers("Alice", "alice@example.com")

        # Unauthenticated rejected
        self.assertEqual(self.client.get("/documents").status_code, 401)

        # Non-PDF extension rejected
        r_txt = self.client.post(
            "/documents/upload",
            headers=headers,
            files={"file": ("notes.txt", b"plain text", "text/plain")},
        )
        self.assertEqual(r_txt.status_code, 400)

        # Fake PDF (missing %PDF- header) rejected
        r_fake = self.client.post(
            "/documents/upload",
            headers=headers,
            files={"file": ("fake.pdf", b"not really a pdf", "application/pdf")},
        )
        self.assertEqual(r_fake.status_code, 400)

        # Blank PDF rejected and leaves no orphan file
        r_blank = self.client.post(
            "/documents/upload",
            headers=headers,
            files={"file": ("blank.pdf", _build_pdf_bytes(None), "application/pdf")},
        )
        self.assertEqual(r_blank.status_code, 400)
        self.assertEqual(os.listdir(_TEST_UPLOAD_DIR), [])

        # Chunk metadata preserves ownership and page number
        chunks = split_pages_into_chunks(
            pages=[{"page": 3, "text": "Transport layer overview."}],
            document_id=99,
            user_id=user["id"],
            filename="CN.pdf",
        )
        self.assertEqual(len(chunks), 1)
        self.assertEqual(chunks[0].metadata["user_id"], user["id"])
        self.assertEqual(chunks[0].metadata["document_id"], 99)
        self.assertEqual(chunks[0].metadata["page"], 3)

    def test_rag_helpers_and_chat_workflow(self):
        self.assertEqual(
            strip_thinking_tags("<think>step 1</think>\nTCP is reliable."),
            "TCP is reliable.",
        )

        mock_vs = MagicMock()
        mock_vs.similarity_search.return_value = []
        with patch("app.services.rag_service.get_vectorstore", return_value=mock_vs):
            retrieve_relevant_chunks("TCP", document_id=10, user_id=5, k=4)
            self.assertEqual(
                mock_vs.similarity_search.call_args.kwargs["filter"],
                {"$and": [{"document_id": 10}, {"user_id": 5}]},
            )

        h_a, _ = self._register_and_get_headers("Alice", "alice@example.com")
        h_b, _ = self._register_and_get_headers("Bob", "bob@example.com")
        doc = self._upload_sample_pdf(h_a)
        doc_id = doc["id"]

        # Ollama error returns 503 with no empty conversation created
        with patch("app.routes.chat.answer_question_from_document", side_effect=RuntimeError("down")):
            r_err = self.client.post(
                "/chat/ask",
                headers=h_a,
                json={"document_id": doc_id, "question": "What is TCP?"},
            )
            self.assertEqual(r_err.status_code, 503)
        self.assertEqual(self.client.get("/chat/conversations", headers=h_a).json(), [])

        # Ask + follow-up
        fake_sources = [{"page": 1, "filename": doc["filename"], "excerpt": "TCP is connection-oriented."}]
        with patch(
            "app.routes.chat.answer_question_from_document",
            return_value=("TCP is reliable.", fake_sources),
        ) as mock_rag:
            r1 = self.client.post(
                "/chat/ask",
                headers=h_a,
                json={"document_id": doc_id, "question": "What is TCP?"},
            )
            self.assertEqual(r1.status_code, 200)
            conv_id = r1.json()["conversation_id"]
            self.assertEqual(r1.json()["assistant_message"]["sources"][0]["page"], 1)
            self.assertEqual(mock_rag.call_args.kwargs["recent_messages"], [])

        with patch(
            "app.routes.chat.answer_question_from_document",
            return_value=("UDP is connectionless.", fake_sources),
        ) as mock_rag:
            r2 = self.client.post(
                "/chat/ask",
                headers=h_a,
                json={"document_id": doc_id, "question": "And UDP?", "conversation_id": conv_id},
            )
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(len(mock_rag.call_args.kwargs["recent_messages"]), 2)

        detail = self.client.get(f"/chat/conversations/{conv_id}", headers=h_a)
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(len(detail.json()["messages"]), 4)

        # Cross-user isolation
        self.assertEqual(
            self.client.post("/chat/ask", headers=h_b, json={"document_id": doc_id, "question": "x"}).status_code,
            404,
        )
        self.assertEqual(self.client.get(f"/chat/conversations/{conv_id}", headers=h_b).status_code, 404)
        self.assertEqual(self.client.get("/chat/conversations", headers=h_b).json(), [])

    def test_notes_workflow_and_cascade_document_delete(self):
        self.assertEqual(len(FORMAT_LABELS), 6)

        h_a, user_a = self._register_and_get_headers("Alice", "alice@example.com")
        h_b, _ = self._register_and_get_headers("Bob", "bob@example.com")
        doc = self._upload_sample_pdf(h_a)
        doc_id = doc["id"]

        # Chroma failure falls back cleanly to PyMuPDF text extraction
        saved_file = os.path.join(_TEST_UPLOAD_DIR, os.listdir(_TEST_UPLOAD_DIR)[0])
        with patch("app.services.notes_service.retrieve_relevant_chunks", side_effect=RuntimeError("down")):
            text = _gather_source_text(saved_file, "TCP", doc_id, user_a["id"])
            self.assertIn("TCP is connection-oriented", text)

        # Invalid format rejected
        r_bad = self.client.post(
            "/notes/generate",
            headers=h_a,
            json={"document_id": doc_id, "topic": "TCP", "note_format": "unknown"},
        )
        self.assertEqual(r_bad.status_code, 422)

        # Generate, update, verify isolation
        with patch(
            "app.routes.notes.generate_notes_from_document",
            return_value=("TCP — Short Notes", "## Summary\n- Reliable delivery"),
        ):
            r_note = self.client.post(
                "/notes/generate",
                headers=h_a,
                json={"document_id": doc_id, "topic": "TCP", "note_format": "short_notes"},
            )
        self.assertEqual(r_note.status_code, 201)
        note_id = r_note.json()["id"]

        r_upd = self.client.put(
            f"/notes/{note_id}",
            headers=h_a,
            json={"title": "TCP Revised", "content": "## Revised\n- Ordered packets"},
        )
        self.assertEqual(r_upd.status_code, 200)
        self.assertEqual(r_upd.json()["title"], "TCP Revised")

        self.assertEqual(self.client.get(f"/notes/{note_id}", headers=h_b).status_code, 404)
        self.assertEqual(self.client.put(f"/notes/{note_id}", headers=h_b, json={"title": "No"}).status_code, 404)
        self.assertEqual(self.client.delete(f"/notes/{note_id}", headers=h_b).status_code, 404)

        # Create a chat on the same document to test cascade delete
        with patch(
            "app.routes.chat.answer_question_from_document",
            return_value=("Answer", []),
        ):
            self.client.post("/chat/ask", headers=h_a, json={"document_id": doc_id, "question": "Q?"})

        # Deleting the document cascades to notes, conversations, file on disk, and vectors
        with patch("app.routes.documents.delete_document_vectors") as mock_del:
            r_del = self.client.delete(f"/documents/{doc_id}", headers=h_a)
            self.assertEqual(r_del.status_code, 200)
            mock_del.assert_called_once_with(document_id=doc_id, user_id=user_a["id"])

        self.assertEqual(self.client.get("/documents", headers=h_a).json(), [])
        self.assertEqual(self.client.get("/notes", headers=h_a).json(), [])
        self.assertEqual(self.client.get("/chat/conversations", headers=h_a).json(), [])
        self.assertEqual(os.listdir(_TEST_UPLOAD_DIR), [])


if __name__ == "__main__":
    unittest.main()
