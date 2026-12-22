import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import DocumentCard from '../components/DocumentCard';
import Sidebar from '../components/Sidebar';
import { getErrorMessage } from '../services/api';
import {
  deleteDocument,
  listDocuments,
  uploadDocument,
} from '../services/documentService';

const MAX_FILE_SIZE_MB = 20;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export default function MyDocuments() {
  const fileInputRef = useRef(null);

  const [documents, setDocuments] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }
  const [docToDelete, setDocToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadDocuments = async () => {
    setLoadingList(true);
    try {
      const data = await listDocuments();
      setDocuments(data);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(error, 'Could not load your documents.'),
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  // Allow Escape key to close the delete confirmation modal.
  useEffect(() => {
    if (!docToDelete || deleting) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setDocToDelete(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [docToDelete, deleting]);

  const validateFileClientSide = (file) => {
    if (!file) return 'Please choose a PDF file.';
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return 'Only PDF files (.pdf) are supported.';
    }
    if (file.size === 0) {
      return 'This file appears to be empty.';
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return `File size exceeds the ${MAX_FILE_SIZE_MB} MB limit.`;
    }
    return null;
  };

  const handleUploadFile = async (file) => {
    if (uploading) return;
    setFeedback(null);

    const validationError = validateFileClientSide(file);
    if (validationError) {
      setFeedback({ type: 'error', message: validationError });
      return;
    }

    setUploading(true);
    try {
      const created = await uploadDocument(file);
      setDocuments((prev) => [created, ...prev]);
      setFeedback({
        type: 'success',
        message: `"${created.filename}" was uploaded and indexed for notes and chat.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(
          error,
          'Could not upload and index this PDF. Please try again.',
        ),
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete || deleting) return;
    setDeleting(true);
    setFeedback(null);

    try {
      await deleteDocument(docToDelete.id);
      setDocuments((prev) => prev.filter((item) => item.id !== docToDelete.id));
      setFeedback({
        type: 'success',
        message: `"${docToDelete.filename}" was deleted along with its indexed vectors.`,
      });
      setDocToDelete(null);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(error, 'Could not delete this document.'),
      });
    } finally {
      setDeleting(false);
    }
  };

  const openFilePicker = () => {
    if (!uploading) {
      fileInputRef.current?.click();
    }
  };

  return (
    <Sidebar>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {/* Header */}
        <header className="pb-6 border-b border-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-semibold text-ink leading-tight">
              My Documents
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Upload study PDFs to generate notes or ask questions about them.
            </p>
          </div>

          <button
            type="button"
            onClick={openFilePicker}
            disabled={uploading}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{uploading ? 'Indexing PDF...' : 'Upload PDF'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="Choose a PDF file to upload"
          />
        </header>

        {/* Feedback banner */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-5 flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-danger/25 bg-danger-soft text-danger'
                : 'border-success/25 bg-success-soft text-success'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {feedback.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-0.5 opacity-70 hover:opacity-100 transition-opacity shrink-0"
              aria-label="Dismiss message"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Upload dropzone strip */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={openFilePicker}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFilePicker();
            }
          }}
          aria-disabled={uploading}
          className={[
            'mt-6 rounded-lg border border-dashed px-5 py-6 text-center transition-colors',
            uploading
              ? 'border-border bg-subtle cursor-wait'
              : isDragging
                ? 'border-accent bg-accent-soft cursor-pointer'
                : 'border-border-strong bg-surface hover:border-accent/60 hover:bg-subtle/60 cursor-pointer',
          ].join(' ')}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">
                Extracting text and indexing your PDF...
              </p>
              <p className="text-xs text-ink-secondary">
                This runs locally using PyMuPDF, ChromaDB, and Ollama. Large PDFs may take a moment.
              </p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 text-sm">
              <Upload className="h-4 w-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <p className="text-ink">
                <span className="font-medium text-accent">Click to choose a PDF</span> or drag and drop it here
              </p>
              <span className="text-xs text-ink-muted">
                · Max {MAX_FILE_SIZE_MB} MB
              </span>
            </div>
          )}
        </div>

        {/* Document list / table */}
        <section className="mt-7" aria-label="Uploaded PDF documents">
          {loadingList ? (
            <div className="border border-border rounded-lg bg-surface px-6 py-12 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
              <span>Loading your documents...</span>
            </div>
          ) : documents.length === 0 ? (
            <div className="border border-border rounded-lg bg-surface px-6 py-14 text-center">
              <FileText
                className="h-8 w-8 text-ink-muted mx-auto"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <h2 className="mt-3 text-base font-semibold text-ink font-sans">
                No documents yet
              </h2>
              <p className="mt-1.5 text-sm text-ink-secondary max-w-sm mx-auto">
                Upload a lecture PDF or chapter handout to start generating notes and
                asking questions.
              </p>
              <button
                type="button"
                onClick={openFilePicker}
                disabled={uploading}
                className="mt-5 inline-flex items-center gap-2 h-9 px-4 rounded-md border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle transition-colors"
              >
                <Upload className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Upload your first PDF</span>
              </button>
            </div>
          ) : (
            <div className="border border-border rounded-lg bg-surface overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="hidden md:table-header-group bg-subtle">
                  <tr>
                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wider text-ink-secondary">
                      Document name
                    </th>
                    <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider text-ink-secondary w-36">
                      Uploaded
                    </th>
                    <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider text-ink-secondary w-28">
                      Size
                    </th>
                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wider text-ink-secondary text-right w-52">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      document={doc}
                      onDeleteClick={setDocToDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Delete confirmation modal */}
      {docToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-doc-title"
        >
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => {
              if (!deleting) setDocToDelete(null);
            }}
            aria-hidden="true"
          />
          <div
            className="relative z-10 w-full max-w-md rounded-lg border border-border bg-surface p-6"
            style={{ boxShadow: 'var(--shadow-popover)' }}
          >
            <h2
              id="delete-doc-title"
              className="text-lg font-semibold text-ink font-sans"
            >
              Delete document?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              This will permanently remove{' '}
              <span className="font-medium text-ink break-words">
                {docToDelete.filename}
              </span>{' '}
              from your library along with its stored PDF file, search embeddings,
              and any linked notes or conversations.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDocToDelete(null)}
                disabled={deleting}
                className="h-9 px-4 rounded-md border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-danger text-white text-sm font-medium hover:bg-danger/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{deleting ? 'Deleting...' : 'Delete PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Sidebar>
  );
}
