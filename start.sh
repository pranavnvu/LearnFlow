#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
UVICORN_BIN="$BACKEND_DIR/venv/bin/uvicorn"

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "Stopping LearnFlow..."
  if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null || true
    wait "$BACKEND_PID" 2>/dev/null || true
  fi
  if [[ -n "$FRONTEND_PID" ]] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
    wait "$FRONTEND_PID" 2>/dev/null || true
  fi
  echo "LearnFlow stopped."
}

trap cleanup INT TERM EXIT

# Preflight checks
if [[ ! -x "$UVICORN_BIN" ]]; then
  echo "Error: Backend virtual environment not found at backend/venv."
  echo "Run these commands first:"
  echo "  cd backend && python3.11 -m venv venv && source venv/bin/activate && pip install -r requirements.txt"
  exit 1
fi

if [[ ! -f "$BACKEND_DIR/.env" ]]; then
  echo "Error: backend/.env is missing."
  echo "Copy backend/.env.example to backend/.env and set a strong JWT_SECRET_KEY."
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "Error: Frontend dependencies are missing (frontend/node_modules not found)."
  echo "Run: cd frontend && npm install"
  exit 1
fi

if command -v curl >/dev/null 2>&1; then
  if ! curl -sf http://localhost:11434/api/tags >/dev/null 2>&1; then
    echo "Warning: Ollama does not appear to be running at http://localhost:11434."
    echo "AI chat, notes generation, and PDF embedding indexing require Ollama (ollama serve)."
    echo ""
  fi
fi

# Start FastAPI backend
echo "Starting FastAPI backend on http://localhost:8000 ..."
(
  cd "$BACKEND_DIR"
  exec "$UVICORN_BIN" app.main:app --reload --port 8000
) &
BACKEND_PID=$!

# Start React + Vite frontend
echo "Starting Vite frontend on http://localhost:5173 ..."
(
  cd "$FRONTEND_DIR"
  exec npm run dev
) &
FRONTEND_PID=$!

echo ""
echo "LearnFlow is starting up:"
echo "  Frontend:     http://localhost:5173"
echo "  Backend API:  http://localhost:8000"
echo "  Swagger Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."
echo ""

wait "$BACKEND_PID" "$FRONTEND_PID"
