# LearnFlow — AI-Powered Learning Platform

LearnFlow is a full-stack study platform that helps students organize PDF lecture notes, generate structured revision notes, and ask grounded questions about their uploaded documents using Retrieval-Augmented Generation (RAG).

It runs **locally** with **Ollama (`qwen3:8b` and `nomic-embed-text`)** so study materials stay private and there are zero API costs.

---

## Features

1. **User Authentication**
   - Student registration, login, and logout with `bcrypt` password hashing and JWT bearer tokens.
   - Protected frontend routes and strict per-student ownership checks across every API endpoint and ChromaDB query.
2. **My Documents (PDF Management)**
   - Drag-and-drop or file-picker PDF upload with extension, size (up to 20 MB), and magic-byte (`%PDF-`) validation.
   - Page-by-page text extraction using **PyMuPDF (`fitz`)**.
   - Automatic chunking, local embedding generation, and storage in **ChromaDB** with `{ user_id, document_id, filename, page }` metadata.
   - Safe deletion removes ChromaDB vectors, the file on disk, and linked notes/conversations.
3. **AI Notes Generator**
   - Generates structured notes grounded in the selected PDF across 6 formats:
     - Short notes
     - Detailed notes
     - Chapter summary
     - Important points
     - Key definitions
     - Exam-oriented revision notes
   - Save, view, edit, and delete notes in SQLite.
4. **AI Study Assistant (RAG Chat)**
   - Ask questions and follow-up questions against a selected PDF.
   - Retrieves relevant chunks strictly filtered by `user_id` and `document_id`.
   - Displays expandable source references (page numbers and excerpts) beneath answers.
   - Strips Qwen 3 `<think>...</think>` blocks for concise student-friendly responses.

---

## Architecture

```text
React + Vite Frontend (localhost:5173)
        │  REST JSON + JWT Bearer Token (Axios)
        ▼
FastAPI Backend (localhost:8000)
  ├── SQLite + SQLAlchemy   (users, documents, notes, chat_conversations, chat_messages)
  ├── uploads/              (raw PDF files)
  ├── PyMuPDF               (page-by-page text extraction)
  ├── LangChain + ChromaDB  (chunking, embeddings, metadata-filtered similarity search)
  └── Local Ollama          (qwen3:8b LLM + nomic-embed-text embeddings)
```

---

## Tech Stack

- **Frontend:** React, JavaScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide React
- **Backend:** Python 3.11, FastAPI, SQLAlchemy, Pydantic, PyJWT, bcrypt
- **PDF & AI:** PyMuPDF, LangChain, ChromaDB, Ollama (`qwen3:8b`, `nomic-embed-text`)
- **Database:** SQLite (relational app data), ChromaDB (vector embeddings)

---

## Folder Structure

```text
LearnFlow/
├── start.sh                       # One-command script to start backend and frontend
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI app, CORS, router mounting
│   │   ├── database.py            # SQLAlchemy engine, SessionLocal, SQLite FK pragma
│   │   ├── models.py              # User, Document, Note, ChatConversation, ChatMessage
│   │   ├── schemas.py             # Pydantic validation & response schemas
│   │   ├── auth.py                # JWT get_current_user dependency
│   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   ├── documents.py
│   │   │   ├── notes.py
│   │   │   └── chat.py
│   │   ├── services/
│   │   │   ├── pdf_service.py
│   │   │   ├── rag_service.py
│   │   │   └── notes_service.py
│   │   ├── vectorstore/
│   │   │   └── chroma_db.py
│   │   └── utils/
│   │       └── security.py
│   ├── tests/
│   │   └── test_api.py            # Isolated unittest suite (mocked LLM/embeddings)
│   ├── uploads/
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── components/            # BrandMark, Navbar, Sidebar, ProtectedRoute, DocumentCard, ChatMessage, FormattedText
    │   ├── context/               # AuthContext
    │   ├── pages/                 # Landing, Login, Register, MyDocuments, NotesGenerator, StudyAssistant
    │   ├── services/              # api, authService, documentService, notesService, chatService
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css              # Design system tokens
    ├── package.json
    ├── vite.config.js
    └── .env.example
```

---

## Local Setup

### Quick Start (after first-time setup)

Once Ollama models, `backend/venv`, `backend/.env`, and `frontend/node_modules` are ready, start both the backend and frontend with one command from the project root:

```bash
./start.sh
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`

Press `Ctrl+C` to stop both servers cleanly.

> First time cloning the project? Complete steps 1–3 below once before running `./start.sh`.

### 1. Pull local Ollama models

Make sure [Ollama](https://ollama.com/) is installed and running:

```bash
ollama pull qwen3.5:9b
ollama pull nomic-embed-text
```

### 2. Backend setup

Use **Python 3.11** (recommended for smooth wheels with `chromadb`, `pydantic`, and `PyMuPDF`):

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
```

Update `JWT_SECRET_KEY` in `backend/.env` with a strong random secret:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Start the API server:

```bash
uvicorn app.main:app --reload --port 8000
```

- Health check: `http://localhost:8000/health`
- Interactive Swagger docs: `http://localhost:8000/docs`

### 3. Frontend setup

In a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Environment Variables

### `backend/.env`
| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./learnflow.db` | SQLite database file path |
| `CHROMA_PERSIST_DIR` | `./chroma_db` | Persistent ChromaDB directory |
| `UPLOAD_DIR` | `./uploads` | Folder for uploaded PDFs |
| `MAX_FILE_SIZE_MB` | `20` | Maximum allowed PDF upload size |
| `JWT_SECRET_KEY` | *(required)* | Secret used to sign JWT tokens |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Access token lifetime |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Local Ollama server URL |
| `OLLAMA_MODEL` | `qwen3:8b` | LLM used for RAG chat and notes |
| `OLLAMA_EMBED_MODEL` | `nomic-embed-text` | Model used for document embeddings |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |

### `frontend/.env`
| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8000` | Base URL for the FastAPI backend |

---

## REST API Reference

| Group | Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- | --- |
| System | `GET` | `/health` | No | Server and Ollama model status |
| Auth | `POST` | `/auth/register` | No | Create student account, return JWT |
| Auth | `POST` | `/auth/login` | No | Verify credentials, return JWT |
| Auth | `POST` | `/auth/logout` | Yes | Confirm logout (client drops JWT) |
| Auth | `GET` | `/auth/me` | Yes | Fetch authenticated student profile |
| Documents | `POST` | `/documents/upload` | Yes | Validate, extract, and index PDF |
| Documents | `GET` | `/documents` | Yes | List student's uploaded PDFs |
| Documents | `GET` | `/documents/{id}` | Yes | Get metadata for one PDF |
| Documents | `DELETE` | `/documents/{id}` | Yes | Delete PDF, vectors, notes, and chats |
| Notes | `POST` | `/notes/generate` | Yes | Generate and save AI notes |
| Notes | `GET` | `/notes` | Yes | List saved notes (`?document_id=` optional) |
| Notes | `GET` | `/notes/{id}` | Yes | Get one saved note |
| Notes | `PUT` | `/notes/{id}` | Yes | Edit note title or content |
| Notes | `DELETE` | `/notes/{id}` | Yes | Delete a saved note |
| Chat | `POST` | `/chat/ask` | Yes | Ask a RAG question on a PDF |
| Chat | `GET` | `/chat/conversations` | Yes | List conversations (`?document_id=` optional) |
| Chat | `GET` | `/chat/conversations/{id}` | Yes | Get messages and source references |

Full request/response schemas and live testing are available at `/docs` (click **Authorize** and paste your JWT token).

---

## Running Automated Tests

The backend test suite uses Python's built-in `unittest`, creates an isolated temporary SQLite database and upload directory, and mocks LLM/embedding calls:

```bash
cd backend
source venv/bin/activate
python -m unittest discover -s tests -v
```

Build check for the frontend:

```bash
cd frontend
npm run build
```

---

## Deployment Notes

Because LearnFlow uses **local Ollama (`qwen3:8b`)**, **SQLite**, and **persistent local ChromaDB**, plan your deployment carefully:

1. **Frontend (Static Hosting — Vercel or Netlify)**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Set environment variable `VITE_API_BASE_URL` to your deployed backend URL (HTTPS).
2. **Backend (Single VPS recommended — e.g., Ubuntu VM with Docker/systemd or DigitalOcean/Hetzner)**
   - Install Python 3.11, run `uvicorn app.main:app --host 0.0.0.0 --port 8000` behind Nginx/Caddy with HTTPS.
   - Set a strong unique `JWT_SECRET_KEY` and set `FRONTEND_ORIGIN` to your exact deployed frontend URL.
   - Keep `learnflow.db`, `uploads/`, and `chroma_db/` on persistent disk with regular backups.
   - Install Ollama on the same server (recommended: 16 GB+ RAM for `qwen3:8b`) **or** point `OLLAMA_BASE_URL` to a reachable Ollama instance.
   - *Note:* Free serverless PaaS tiers typically do not run `qwen3:8b` locally and have ephemeral filesystems, so a small VPS is the simplest fit for this exact local-Ollama architecture.
3. **Pre-deployment checklist**
   - Confirm `.env`, `learnflow.db`, `uploads/*`, and `chroma_db/` are not committed to Git (already handled in `.gitignore`).
   - Run the backend test suite and `npm run build`.
   - Test registration, upload, RAG chat, notes CRUD, and cross-user isolation on the live environment.
