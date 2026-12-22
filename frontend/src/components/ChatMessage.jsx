import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import FormattedText from './FormattedText';

export default function ChatMessage({ message }) {
  const [expandedSource, setExpandedSource] = useState(null);
  const isUser = message.role === 'user';
  const sources = Array.isArray(message.sources) ? message.sources : [];

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[75%] rounded-lg bg-subtle border border-border px-4 py-2.5 text-[14.5px] leading-[1.6] text-ink whitespace-pre-wrap break-words">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <article className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        <span>LearnFlow Assistant</span>
      </div>

      <div className="pl-3.5 border-l border-border">
        <FormattedText content={message.content} />

        {sources.length > 0 && (
          <div className="mt-4 pt-3 border-t border-border/80">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-secondary">
                <BookOpen className="h-3.5 w-3.5 text-info" aria-hidden="true" />
                Sources
              </span>

              {sources.map((src, idx) => {
                const isOpen = expandedSource === idx;
                return (
                  <button
                    key={`${src.page}-${idx}`}
                    type="button"
                    onClick={() => setExpandedSource(isOpen ? null : idx)}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11.5px] font-mono transition-colors border',
                      isOpen
                        ? 'bg-info-soft text-info border-info/30'
                        : 'bg-surface text-ink-secondary border-border hover:border-border-strong hover:text-ink',
                    ].join(' ')}
                    aria-expanded={isOpen}
                  >
                    <span>p. {src.page || '?'}</span>
                    {isOpen ? (
                      <ChevronUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {expandedSource !== null && sources[expandedSource] && (
              <div className="mt-2.5 rounded-md border border-border bg-canvas px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
                <p className="font-medium text-ink mb-1">
                  {sources[expandedSource].filename} · Page {sources[expandedSource].page || '?'}
                </p>
                <p className="italic">&ldquo;{sources[expandedSource].excerpt}&rdquo;</p>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
