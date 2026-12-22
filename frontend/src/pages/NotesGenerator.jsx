import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  NotebookPen,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import FormattedText from '../components/FormattedText';
import Sidebar from '../components/Sidebar';
import { getErrorMessage } from '../services/api';
import { formatUploadDate, listDocuments } from '../services/documentService';
import {
  NOTE_FORMATS,
  deleteNote,
  generateNote,
  listNotes,
  updateNote,
} from '../services/notesService';

export default function NotesGenerator() {
  const [searchParams] = useSearchParams();
  const initialDocParam = searchParams.get('documentId');

  const [documents, setDocuments] = useState([]);
  const [notes, setNotes] = useState([]);
  const [activeNote, setActiveNote] = useState(null);

  // Generator form state
  const [selectedDocId, setSelectedDocId] = useState('');
  const [topic, setTopic] = useState('');
  const [noteFormat, setNoteFormat] = useState('short_notes');

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  // Async & feedback state
  const [loadingInit, setLoadingInit] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }

  useEffect(() => {
    let isMounted = true;

    async function loadInitial() {
      setLoadingInit(true);
      try {
        const [docsData, notesData] = await Promise.all([
          listDocuments(),
          listNotes(),
        ]);

        if (!isMounted) return;
        setDocuments(docsData);
        setNotes(notesData);

        if (docsData.length > 0) {
          const matched = initialDocParam
            ? docsData.find((d) => String(d.id) === String(initialDocParam))
            : null;
          setSelectedDocId(String(matched ? matched.id : docsData[0].id));
        }

        if (notesData.length > 0) {
          setActiveNote(notesData[0]);
        }
      } catch (err) {
        if (isMounted) {
          setFeedback({
            type: 'error',
            message: getErrorMessage(err, 'Could not load documents or saved notes.'),
          });
        }
      } finally {
        if (isMounted) {
          setLoadingInit(false);
        }
      }
    }

    loadInitial();
    return () => {
      isMounted = false;
    };
  }, [initialDocParam]);

  // Escape closes the delete confirmation modal.
  useEffect(() => {
    if (!noteToDelete || deleting) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setNoteToDelete(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [noteToDelete, deleting]);

  const handleSelectNote = (note) => {
    if (saving || deleting) return;
    setActiveNote(note);
    setIsEditing(false);
    setFeedback(null);
  };

  const handleGenerate = async (event) => {
    event.preventDefault();
    setFeedback(null);

    if (!selectedDocId) {
      setFeedback({ type: 'error', message: 'Select a PDF document first.' });
      return;
    }
    if (topic.trim().length < 2) {
      setFeedback({
        type: 'error',
        message: 'Enter a topic or chapter name (at least 2 characters).',
      });
      return;
    }

    setGenerating(true);
    try {
      const created = await generateNote({
        documentId: selectedDocId,
        topic: topic.trim(),
        noteFormat,
      });

      setNotes((prev) => [created, ...prev]);
      setActiveNote(created);
      setIsEditing(false);
      setFeedback({
        type: 'success',
        message: 'Notes generated and saved to your library.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(
          err,
          'Could not generate notes. Make sure Ollama is running with qwen3:8b.',
        ),
      });
    } finally {
      setGenerating(false);
    }
  };

  const startEditing = () => {
    if (!activeNote) return;
    setEditTitle(activeNote.title);
    setEditContent(activeNote.content);
    setIsEditing(true);
    setFeedback(null);
  };

  const handleSaveEdit = async () => {
    if (!activeNote || saving) return;
    const trimmedTitle = editTitle.trim();
    const trimmedContent = editContent.trim();

    if (trimmedTitle.length < 2) {
      setFeedback({ type: 'error', message: 'Note title must be at least 2 characters.' });
      return;
    }
    if (!trimmedContent) {
      setFeedback({ type: 'error', message: 'Note content cannot be empty.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateNote(activeNote.id, {
        title: trimmedTitle,
        content: trimmedContent,
      });

      setActiveNote(updated);
      setNotes((prev) => [
        updated,
        ...prev.filter((item) => item.id !== updated.id),
      ]);
      setIsEditing(false);
      setFeedback({ type: 'success', message: 'Changes saved.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not save changes to this note.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!noteToDelete || deleting) return;
    setDeleting(true);
    setFeedback(null);

    try {
      await deleteNote(noteToDelete.id);
      const remaining = notes.filter((item) => item.id !== noteToDelete.id);
      setNotes(remaining);

      if (activeNote?.id === noteToDelete.id) {
        setActiveNote(remaining[0] || null);
        setIsEditing(false);
      }

      setNoteToDelete(null);
      setFeedback({ type: 'success', message: 'Note deleted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not delete this note.'),
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Sidebar>
      <div className="min-h-[calc(100vh-3.5rem)] lg:h-screen flex flex-col lg:flex-row bg-canvas overflow-hidden">
        {/* Left pane: generator form + saved notes */}
        <aside className="lg:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-surface flex flex-col lg:h-screen">
          <div className="p-5 border-b border-border">
            <h1 className="text-[22px] font-semibold text-ink leading-tight">
              AI Notes Generator
            </h1>
            <p className="mt-1 text-xs text-ink-secondary">
              Create structured revision notes from any uploaded PDF.
            </p>

            <form onSubmit={handleGenerate} className="mt-5 space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor="notes-doc-select"
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Document
                </label>
                <select
                  id="notes-doc-select"
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  disabled={documents.length === 0 || generating}
                  className="w-full h-9 rounded-md border border-border-strong bg-canvas px-2.5 text-sm text-ink disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {documents.length === 0 ? (
                    <option value="">No PDFs uploaded yet</option>
                  ) : (
                    documents.map((doc) => (
                      <option key={doc.id} value={String(doc.id)}>
                        {doc.filename}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="notes-topic-input"
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Topic or chapter
                </label>
                <input
                  id="notes-topic-input"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  disabled={documents.length === 0 || generating}
                  placeholder="e.g., TCP and UDP"
                  className="w-full h-9 rounded-md border border-border-strong bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted focus:bg-surface disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label
                  htmlFor="notes-format-select"
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Note format
                </label>
                <select
                  id="notes-format-select"
                  value={noteFormat}
                  onChange={(e) => setNoteFormat(e.target.value)}
                  disabled={documents.length === 0 || generating}
                  className="w-full h-9 rounded-md border border-border-strong bg-canvas px-2.5 text-sm text-ink disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {NOTE_FORMATS.map((fmt) => (
                    <option key={fmt.value} value={fmt.value}>
                      {fmt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={documents.length === 0 || generating}
                className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <NotebookPen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{generating ? 'Generating notes...' : 'Generate notes'}</span>
              </button>
            </form>
          </div>

          {/* Saved notes list */}
          <div className="flex-1 overflow-y-auto p-3 max-h-64 lg:max-h-none">
            <p className="px-2 pt-1 pb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Saved notes ({notes.length})
            </p>

            {loadingInit ? (
              <div className="px-2 py-4 flex items-center gap-2 text-xs text-ink-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" />
                <span>Loading notes...</span>
              </div>
            ) : notes.length === 0 ? (
              <p className="px-2 py-4 text-xs leading-relaxed text-ink-muted">
                Generated notes are saved automatically and will appear here.
              </p>
            ) : (
              <ul className="space-y-1">
                {notes.map((note) => {
                  const isActive = activeNote?.id === note.id;
                  return (
                    <li key={note.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectNote(note)}
                        className={[
                          'w-full text-left px-2.5 py-2.5 rounded-md transition-colors',
                          isActive
                            ? 'bg-accent-soft text-accent'
                            : 'text-ink hover:bg-subtle',
                        ].join(' ')}
                      >
                        <p className="text-[13.5px] font-medium truncate">{note.title}</p>
                        <p
                          className={[
                            'mt-0.5 text-[11.5px] truncate tabular-nums',
                            isActive ? 'text-accent/80' : 'text-ink-muted',
                          ].join(' ')}
                        >
                          {note.document_filename || 'Document'} ·{' '}
                          {formatUploadDate(note.updated_at)}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right pane: spacious reading / editing sheet */}
        <section className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-[76ch] mx-auto space-y-5">
            {feedback && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm ${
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
                  className="opacity-70 hover:opacity-100 shrink-0"
                  aria-label="Dismiss message"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {generating ? (
              <div className="border border-border rounded-lg bg-surface px-6 py-16 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-accent mx-auto" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-ink">
                  Generating notes with Ollama...
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  This runs locally using <span className="font-mono">qwen3:8b</span> and may take a few seconds.
                </p>
              </div>
            ) : loadingInit ? (
              <div className="py-20 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
                <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
                <span>Loading workspace...</span>
              </div>
            ) : documents.length === 0 ? (
              <div className="border border-border rounded-lg bg-surface px-6 py-16 text-center">
                <FileText
                  className="h-8 w-8 text-ink-muted mx-auto"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <h2 className="mt-3 text-xl font-semibold text-ink">
                  Upload a PDF to generate notes
                </h2>
                <p className="mt-2 text-sm text-ink-secondary max-w-md mx-auto">
                  Add your lecture PDFs in My Documents, then choose a topic and note
                  format here.
                </p>
                <Link
                  to="/documents"
                  className="mt-5 inline-flex items-center justify-center h-9 px-4 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
                >
                  Go to My Documents
                </Link>
              </div>
            ) : !activeNote ? (
              <div className="border border-border rounded-lg bg-surface px-6 py-16 text-center">
                <NotebookPen
                  className="h-8 w-8 text-ink-muted mx-auto"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <h2 className="mt-3 text-xl font-semibold text-ink">
                  Ready to create study notes
                </h2>
                <p className="mt-2 text-sm text-ink-secondary max-w-md mx-auto">
                  Pick a document, enter a topic or chapter name, select one of the six
                  formats on the left, and click Generate notes.
                </p>
              </div>
            ) : (
              <article className="border border-border rounded-lg bg-surface overflow-hidden">
                {/* Note header toolbar */}
                <header className="px-5 sm:px-8 py-5 border-b border-border flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div>
                        <label htmlFor="edit-note-title" className="sr-only">
                          Note title
                        </label>
                        <input
                          id="edit-note-title"
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full h-10 px-3 rounded-md border border-border-strong bg-canvas text-base font-semibold text-ink focus:bg-surface"
                        />
                      </div>
                    ) : (
                      <h2 className="text-[24px] leading-[1.25] font-semibold text-ink break-words">
                        {activeNote.title}
                      </h2>
                    )}

                    <p className="mt-2 text-xs text-ink-secondary tabular-nums">
                      Source:{' '}
                      <span className="font-medium text-ink">
                        {activeNote.document_filename || 'Document'}
                      </span>{' '}
                      · Updated {formatUploadDate(activeNote.updated_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsEditing(false)}
                          disabled={saving}
                          className="h-8 px-3 rounded-md border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          disabled={saving}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-accent text-white text-xs font-medium hover:bg-accent-hover disabled:opacity-60 transition-colors"
                        >
                          {saving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{saving ? 'Saving...' : 'Save changes'}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={startEditing}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setNoteToDelete(activeNote)}
                          className="inline-flex items-center justify-center h-8 w-8 rounded-md text-ink-secondary hover:text-danger hover:bg-danger-soft transition-colors"
                          title="Delete note"
                          aria-label="Delete note"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </header>

                {/* Note body */}
                <div className="px-5 sm:px-8 py-6">
                  {isEditing ? (
                    <div>
                      <label htmlFor="edit-note-content" className="sr-only">
                        Note content
                      </label>
                      <textarea
                        id="edit-note-content"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        rows={18}
                        className="w-full rounded-md border border-border-strong bg-canvas p-4 text-sm leading-[1.7] text-ink font-mono focus:bg-surface"
                      />
                      <p className="mt-2 text-xs text-ink-muted">
                        Supports headings (##), bullet lists (-), numbered lists (1.), **bold**, and `code`.
                      </p>
                    </div>
                  ) : (
                    <FormattedText content={activeNote.content} />
                  )}
                </div>
              </article>
            )}
          </div>
        </section>
      </div>

      {/* Delete confirmation modal */}
      {noteToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-note-title"
        >
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => {
              if (!deleting) setNoteToDelete(null);
            }}
            aria-hidden="true"
          />
          <div
            className="relative z-10 w-full max-w-md rounded-lg border border-border bg-surface p-6"
            style={{ boxShadow: 'var(--shadow-popover)' }}
          >
            <h2
              id="delete-note-title"
              className="text-lg font-semibold text-ink font-sans"
            >
              Delete note?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              This will permanently remove{' '}
              <span className="font-medium text-ink break-words">
                {noteToDelete.title}
              </span>{' '}
              from your saved notes.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setNoteToDelete(null)}
                disabled={deleting}
                className="h-9 px-4 rounded-md border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-danger text-white text-sm font-medium hover:bg-danger/90 disabled:opacity-60 transition-colors"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{deleting ? 'Deleting...' : 'Delete note'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Sidebar>
  );
}
