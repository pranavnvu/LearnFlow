import { FileText, MessageSquare, NotebookPen, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatFileSize, formatUploadDate } from '../services/documentService';

export default function DocumentCard({ document, onDeleteClick }) {
  return (
    <tr className="border-t border-border hover:bg-canvas/70 transition-colors">
      {/* Document name (also stacks date + size on mobile) */}
      <td className="px-4 py-3.5 sm:px-5">
        <div className="flex items-start gap-3 min-w-0">
          <FileText
            className="h-[18px] w-[18px] text-accent shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink break-words">
              {document.filename}
            </p>
            <p className="mt-1 md:hidden text-xs text-ink-secondary tabular-nums">
              {formatUploadDate(document.uploaded_at)} · {formatFileSize(document.file_size)}
            </p>

            {/* Mobile action row */}
            <div className="mt-2.5 flex md:hidden flex-wrap items-center gap-2">
              <Link
                to={`/notes?documentId=${document.id}`}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors"
              >
                <NotebookPen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Notes</span>
              </Link>
              <Link
                to={`/assistant?documentId=${document.id}`}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors"
              >
                <MessageSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Chat</span>
              </Link>
              <button
                type="button"
                onClick={() => onDeleteClick(document)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-ink-secondary hover:text-danger hover:bg-danger-soft transition-colors"
                aria-label={`Delete ${document.filename}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      </td>

      {/* Upload date (desktop) */}
      <td className="hidden md:table-cell px-4 py-3.5 text-sm text-ink-secondary whitespace-nowrap tabular-nums">
        {formatUploadDate(document.uploaded_at)}
      </td>

      {/* File size (desktop) */}
      <td className="hidden md:table-cell px-4 py-3.5 text-sm text-ink-secondary whitespace-nowrap tabular-nums font-mono text-[13px]">
        {formatFileSize(document.file_size)}
      </td>

      {/* Actions (desktop) */}
      <td className="hidden md:table-cell px-5 py-3.5 text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          <Link
            to={`/notes?documentId=${document.id}`}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:border-border-strong hover:bg-subtle transition-colors"
          >
            <NotebookPen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Notes</span>
          </Link>
          <Link
            to={`/assistant?documentId=${document.id}`}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:border-border-strong hover:bg-subtle transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Chat</span>
          </Link>
          <button
            type="button"
            onClick={() => onDeleteClick(document)}
            className="inline-flex items-center justify-center h-8 w-8 rounded-md text-ink-secondary hover:text-danger hover:bg-danger-soft transition-colors"
            title={`Delete ${document.filename}`}
            aria-label={`Delete ${document.filename}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}
