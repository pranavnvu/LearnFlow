import {
  ArrowRight,
  FileText,
  Lock,
  MessageSquare,
  NotebookPen,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: FileText,
    title: 'Organize study PDFs',
    description:
      'Keep lecture notes, chapters, and handouts in one clean library. Text is extracted and indexed as soon as you upload.',
  },
  {
    icon: NotebookPen,
    title: 'Generate structured notes',
    description:
      'Turn any uploaded PDF into short notes, detailed explanations, chapter summaries, key definitions, or exam revision sheets.',
  },
  {
    icon: MessageSquare,
    title: 'Ask grounded questions',
    description:
      'Chat directly with a selected PDF using retrieval-augmented generation and see the source references behind each answer.',
  },
  {
    icon: Lock,
    title: 'Private by design',
    description:
      'Every student sees only their own documents, notes, and conversations. All AI inference runs locally with Ollama.',
  },
];

export default function Landing() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-widest text-accent">
                Study workspace for PDFs
              </p>
              <h1 className="mt-4 text-[34px] sm:text-[42px] leading-[1.14] font-semibold text-ink">
                Read less noise. Keep the ideas that matter.
              </h1>
              <p className="mt-5 text-[15.5px] leading-[1.65] text-ink-secondary max-w-md">
                LearnFlow helps you organize lecture PDFs, generate structured revision
                notes, and ask questions grounded directly in your own study material.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={isAuthenticated ? '/documents' : '/register'}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
                >
                  <span>{isAuthenticated ? 'Open My Documents' : 'Get started'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="inline-flex items-center h-10 px-4 rounded-md border border-border-strong bg-surface text-ink text-sm font-medium hover:bg-subtle transition-colors"
                  >
                    Log in
                  </Link>
                )}
              </div>
            </div>

            {/* Realistic workspace preview */}
            <div className="lg:col-span-7">
              <div
                className="border border-border rounded-lg bg-surface overflow-hidden"
                style={{ boxShadow: 'var(--shadow-popover)' }}
                aria-label="Preview of LearnFlow workspace showing uploaded documents and an answered question"
              >
                {/* Fake window strip */}
                <div className="h-10 px-4 bg-subtle border-b border-border flex items-center justify-between text-xs text-ink-secondary">
                  <span className="font-medium text-ink">My Documents &rsaquo; Computer_Networks_Ch4.pdf</span>
                  <span className="font-mono text-[11px] text-ink-muted">4.2 MB</span>
                </div>

                {/* Inner two-pane editorial preview */}
                <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-border">
                  <div className="sm:col-span-5 p-4 bg-canvas/60">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-3">
                      Library
                    </p>
                    <ul className="space-y-2 text-[13px]">
                      <li className="px-2.5 py-2 rounded-md bg-accent-soft text-accent font-medium flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Computer_Networks_Ch4.pdf</span>
                      </li>
                      <li className="px-2.5 py-2 rounded-md text-ink-secondary flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="truncate">DBMS_Normalization.pdf</span>
                      </li>
                      <li className="px-2.5 py-2 rounded-md text-ink-secondary flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="truncate">OS_Scheduling_Notes.pdf</span>
                      </li>
                    </ul>
                  </div>

                  <div className="sm:col-span-7 p-4 sm:p-5 space-y-4">
                    <div className="bg-subtle rounded-md px-3.5 py-2.5 text-[13px] text-ink">
                      What is the difference between TCP and UDP?
                    </div>

                    <div className="space-y-2.5 text-[13px] leading-[1.6] text-ink-secondary">
                      <p>
                        <strong className="font-semibold text-ink">TCP</strong> is
                        connection-oriented and guarantees ordered, reliable delivery
                        using acknowledgements and retransmission.
                      </p>
                      <p>
                        <strong className="font-semibold text-ink">UDP</strong> is
                        connectionless with lower overhead, making it suited for
                        time-sensitive traffic such as streaming and DNS lookups.
                      </p>
                    </div>

                    <div className="pt-2 border-t border-border flex items-center gap-2 text-[11.5px] text-info">
                      <span className="px-2 py-0.5 rounded bg-info-soft font-mono">
                        Source · p. 12
                      </span>
                      <span className="px-2 py-0.5 rounded bg-info-soft font-mono">
                        Source · p. 14
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature breakdown (editorial rule layout, not repeated card boxes) */}
        <section className="border-t border-border bg-surface">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16">
            <div className="max-w-xl mb-10">
              <h2 className="text-2xl sm:text-[26px] font-semibold text-ink">
                Everything needed to revise from your own course material
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                No dashboards, streaks, or clutter — just three focused tools built
                around the PDFs you already study from.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-border">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon;
                const borderClasses = [
                  'py-7 border-b border-border',
                  index % 2 === 0 ? 'md:pr-10 md:border-r' : 'md:pl-10',
                ].join(' ');
                return (
                  <div key={feature.title} className={borderClasses}>
                    <div className="flex items-start gap-3.5">
                      <Icon
                        className="h-5 w-5 text-accent shrink-0 mt-0.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-[15.5px] font-semibold text-ink">
                          {feature.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-[1.6] text-ink-secondary">
                          {feature.description}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-canvas">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ink-secondary">
          <span className="font-medium text-ink">LearnFlow</span>
          <span>Local-first AI learning platform powered by FastAPI, React, ChromaDB, and Ollama.</span>
        </div>
      </footer>
    </div>
  );
}
