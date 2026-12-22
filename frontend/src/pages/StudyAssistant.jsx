import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  History,
  Loader2,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import ChatMessage from '../components/ChatMessage';
import Sidebar from '../components/Sidebar';
import { getErrorMessage } from '../services/api';
import {
  askQuestion,
  getConversation,
  listConversations,
} from '../services/chatService';
import { listDocuments } from '../services/documentService';

const SAMPLE_PROMPTS = [
  'Summarize the main concepts covered in this document.',
  'List the key definitions introduced in this chapter.',
  'What are the most important points for exam revision?',
];

export default function StudyAssistant() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDocParam = searchParams.get('documentId');

  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [question, setQuestion] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Load user documents and conversation list on mount.
  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      setLoadingInit(true);
      setError('');
      try {
        const [docsData, convsData] = await Promise.all([
          listDocuments(),
          listConversations(),
        ]);

        if (!isMounted) return;
        setDocuments(docsData);
        setConversations(convsData);

        if (docsData.length > 0) {
          const matched = initialDocParam
            ? docsData.find((d) => String(d.id) === String(initialDocParam))
            : null;
          setSelectedDocId(String(matched ? matched.id : docsData[0].id));
        }
      } catch (err) {
        if (isMounted) {
          setError(getErrorMessage(err, 'Could not load documents or chat history.'));
        }
      } finally {
        if (isMounted) {
          setLoadingInit(false);
        }
      }
    }

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [initialDocParam]);

  // Keep conversation scrolled smoothly to the newest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const selectedDocument = documents.find((d) => String(d.id) === String(selectedDocId));

  const handleSelectDocument = (nextDocId) => {
    if (nextDocId === selectedDocId) return;
    setSelectedDocId(nextDocId);
    setActiveConversationId(null);
    setMessages([]);
    setError('');
    if (nextDocId) {
      setSearchParams({ documentId: nextDocId }, { replace: true });
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setError('');
    setHistoryOpen(false);
    inputRef.current?.focus();
  };

  const handleOpenConversation = async (convId) => {
    if (loadingConversation || sending) return;
    setError('');
    setLoadingConversation(true);
    setHistoryOpen(false);

    try {
      const detail = await getConversation(convId);
      setActiveConversationId(detail.id);
      setSelectedDocId(String(detail.document_id));
      setMessages(detail.messages || []);
      setSearchParams({ documentId: String(detail.document_id) }, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load this conversation.'));
    } finally {
      setLoadingConversation(false);
    }
  };

  const sendQuestion = async (textOverride = null) => {
    const trimmed = (textOverride ?? question).trim();
    if (!trimmed || !selectedDocId || sending) return;

    setError('');
    const previousQuestion = question;
    const optimisticUserMessage = {
      id: `temp-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      sources: [],
    };

    setQuestion('');
    setMessages((prev) => [...prev, optimisticUserMessage]);
    setSending(true);

    try {
      const response = await askQuestion({
        documentId: selectedDocId,
        question: trimmed,
        conversationId: activeConversationId,
      });

      setActiveConversationId(response.conversation_id);
      setMessages((prev) => [
        ...prev.filter((msg) => msg.id !== optimisticUserMessage.id),
        response.user_message,
        response.assistant_message,
      ]);

      // Refresh history sidebar cleanly if a new conversation was started.
      if (!activeConversationId) {
        const updatedConvs = await listConversations();
        setConversations(updatedConvs);
      }
    } catch (err) {
      // Restore the draft question so students never lose what they typed.
      setMessages((prev) => prev.filter((msg) => msg.id !== optimisticUserMessage.id));
      setQuestion(textOverride ?? previousQuestion);
      setError(
        getErrorMessage(
          err,
          'Could not generate an answer. Make sure Ollama is running with qwen3:8b.',
        ),
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendQuestion();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendQuestion();
    }
  };

  const HistoryList = () => (
    <div className="flex h-full flex-col">
      <div className="p-3 border-b border-border flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors"
        >
          <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>New chat</span>
        </button>
        <button
          type="button"
          onClick={() => setHistoryOpen(false)}
          className="xl:hidden p-1.5 rounded-md text-ink-secondary hover:text-ink"
          aria-label="Close conversation history"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <p className="px-2.5 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          Conversations
        </p>

        {conversations.length === 0 ? (
          <p className="px-2.5 py-4 text-xs leading-relaxed text-ink-muted">
            Your past questions and answers will appear here.
          </p>
        ) : (
          conversations.map((conv) => {
            const isActive = activeConversationId === conv.id;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => handleOpenConversation(conv.id)}
                className={[
                  'w-full text-left px-2.5 py-2 rounded-md transition-colors',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink hover:bg-subtle',
                ].join(' ')}
              >
                <p className="text-[13px] font-medium truncate">{conv.title}</p>
                <p
                  className={[
                    'mt-0.5 text-[11px] truncate',
                    isActive ? 'text-accent/80' : 'text-ink-muted',
                  ].join(' ')}
                >
                  {conv.document_filename || 'Document'}
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <Sidebar>
      <div className="h-[calc(100vh-3.5rem)] lg:h-screen flex bg-canvas overflow-hidden">
        {/* Desktop conversation history rail */}
        <aside className="hidden xl:block w-64 shrink-0 border-r border-border bg-canvas/80">
          <HistoryList />
        </aside>

        {/* Mobile/tablet conversation history drawer */}
        {historyOpen && (
          <div className="xl:hidden fixed inset-0 z-40 flex justify-end">
            <div
              className="fixed inset-0 bg-ink/25"
              onClick={() => setHistoryOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-50 w-72 max-w-[85vw] bg-canvas border-l border-border h-full">
              <HistoryList />
            </aside>
          </div>
        )}

        {/* Main chat column */}
        <section className="flex-1 min-w-0 flex flex-col">
          {/* Top toolbar with document selector */}
          <header className="shrink-0 min-h-16 px-4 sm:px-6 py-3 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <label
                htmlFor="assistant-doc-select"
                className="text-xs font-medium uppercase tracking-wider text-ink-secondary shrink-0 hidden sm:inline"
              >
                Document
              </label>
              <select
                id="assistant-doc-select"
                value={selectedDocId}
                onChange={(e) => handleSelectDocument(e.target.value)}
                disabled={documents.length === 0 || sending}
                className="h-9 max-w-full sm:max-w-sm flex-1 rounded-md border border-border-strong bg-surface px-3 text-sm text-ink disabled:opacity-50 disabled:cursor-not-allowed"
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNewChat}
                className="xl:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>New</span>
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="xl:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors"
                aria-label="Open conversation history"
              >
                <History className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                <span>History</span>
              </button>
            </div>
          </header>

          {/* Conversation scroll area */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-7">
              {error && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-md border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setError('')}
                    className="opacity-70 hover:opacity-100 shrink-0"
                    aria-label="Dismiss error"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {loadingInit ? (
                <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
                  <span>Loading AI Study Assistant...</span>
                </div>
              ) : documents.length === 0 ? (
                <div className="py-16 text-center">
                  <FileText
                    className="h-8 w-8 text-ink-muted mx-auto"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <h1 className="mt-3 text-xl font-semibold text-ink">
                    Upload a PDF to start asking questions
                  </h1>
                  <p className="mt-2 text-sm text-ink-secondary max-w-md mx-auto">
                    Add lecture notes or a chapter PDF in My Documents, then return here
                    to chat with its content.
                  </p>
                  <Link
                    to="/documents"
                    className="mt-5 inline-flex items-center justify-center h-9 px-4 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
                  >
                    Go to My Documents
                  </Link>
                </div>
              ) : loadingConversation ? (
                <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
                  <span>Loading conversation...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="pt-8 sm:pt-14 pb-6">
                  <p className="text-xs font-medium uppercase tracking-wider text-accent">
                    AI Study Assistant
                  </p>
                  <h1 className="mt-2 text-[26px] sm:text-[30px] font-semibold text-ink leading-tight">
                    Ask anything about {selectedDocument?.filename}
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary max-w-xl">
                    Answers are retrieved directly from the selected PDF using ChromaDB
                    and generated locally with Ollama. Source page references appear
                    below each answer.
                  </p>

                  <div className="mt-7 space-y-2 max-w-lg">
                    <p className="text-xs font-medium text-ink-muted">Try asking</p>
                    {SAMPLE_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendQuestion(prompt)}
                        disabled={sending}
                        className="w-full text-left px-3.5 py-2.5 rounded-md border border-border bg-surface text-sm text-ink hover:border-border-strong hover:bg-subtle/60 disabled:opacity-50 transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2.5 text-sm text-ink-secondary pl-3.5 border-l border-border">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
                  <span>Searching document and generating answer...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Bottom message composer */}
          <div className="shrink-0 border-t border-border bg-surface px-4 sm:px-6 py-3.5">
            <form
              onSubmit={handleSubmit}
              className="max-w-3xl mx-auto flex items-end gap-2.5"
            >
              <label htmlFor="chat-question-input" className="sr-only">
                Ask a question about the selected PDF
              </label>
              <textarea
                ref={inputRef}
                id="chat-question-input"
                rows={1}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={documents.length === 0 || sending}
                placeholder={
                  selectedDocument
                    ? `Ask a question about ${selectedDocument.filename}...`
                    : 'Upload a PDF to begin...'
                }
                className="flex-1 min-h-[42px] max-h-36 resize-y rounded-md border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              />
              <button
                type="submit"
                disabled={documents.length === 0 || !question.trim() || sending}
                className="inline-flex items-center justify-center gap-1.5 h-[42px] px-4 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                aria-label="Send question"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
            <p className="max-w-3xl mx-auto mt-1.5 text-[11.5px] text-ink-muted">
              Press Enter to send, Shift+Enter for a new line.
            </p>
          </div>
        </section>
      </div>
    </Sidebar>
  );
}
