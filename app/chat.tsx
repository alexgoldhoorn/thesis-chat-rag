"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useRef, useState } from "react";
import { SLUG_PATTERN, type DocInfo } from "@/app/lib/focus";
import { groupDocs } from "@/app/lib/library";

// Mirrors the route's limit; the route still enforces it.
const MAX_QUESTION_CHARS = 1000;

const SITE_URL = "https://alex.goldhoorn.net";

const GENERAL_SUGGESTIONS = [
  "What is the main contribution of the PhD thesis?",
  "How do the robots search for and track people?",
  "Which LLM coding patterns do the articles recommend?",
];
const FOCUSED_SUGGESTIONS = [
  "What is the main contribution of this document?",
  "Which methods does it compare?",
  "What were the results?",
];

type Focus =
  | { state: "none" }
  | { state: "loading" }
  | { state: "focused"; doc: DocInfo }
  | { state: "unknown" }
  | { state: "unavailable" };

// The route answers errors as {"error": "..."}; anything else (e.g. the proxy's
// 429 page) gets the generic message.
function errorText(error: Error) {
  try {
    const parsed = JSON.parse(error.message);
    if (typeof parsed?.error === "string") return parsed.error;
  } catch {}
  return "The answer didn't come through. Try again in a moment.";
}

type ToolOutput = { query?: string; papers?: unknown[]; paper?: { title?: string }; error?: string };
type ToolInput = { query?: string; title?: string; id?: string; direction?: string };

const TOOL_LABELS: Record<string, string> = {
  "tool-arxiv_search": "Searched arXiv",
  "tool-scholar_search": "Searched Semantic Scholar",
  "tool-scholar_paper": "Looked up on Semantic Scholar",
  "tool-scholar_links": "Listed on Semantic Scholar",
};

// One status line per research-tool call, shown above the answer text.
function toolStatus(part: UIMessage["parts"][number]) {
  const label = TOOL_LABELS[part.type];
  if (!label || !("state" in part)) return null;
  const input = (("input" in part && part.input) || {}) as ToolInput;
  const subject =
    input.direction ?? `“${input.query ?? input.title ?? input.id ?? ""}”`;
  if (part.state === "output-available") {
    const output = (("output" in part && part.output) || {}) as ToolOutput;
    if (output.error) return `${label}: ${output.error}`;
    if (output.paper) return `${label}: “${output.paper.title}”`;
    return `${label}: ${subject} (${output.papers?.length ?? 0} results)`;
  }
  if (part.state === "output-error") return `${label}: failed.`;
  return `${label.replace(/^(Searched|Looked up|Listed)/, "Looking up")}: ${subject}…`;
}

// Keeps ?doc= in the address bar in step with the focus, so a reload or a
// copied link opens the same view.
function setDocParam(slug: string | null) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set("doc", slug);
  else url.searchParams.delete("doc");
  window.history.replaceState(null, "", url);
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 animate-spin motion-reduce:animate-none text-primary" fill="none">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const closeButton =
  "shrink-0 -my-2.5 -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer transition-colors";

export default function Chat({
  doc,
  question,
}: {
  doc: string | null;
  question: string;
}) {
  const [input, setInput] = useState(question.slice(0, MAX_QUESTION_CHARS));
  const [focus, setFocus] = useState<Focus>(
    doc === null
      ? { state: "none" }
      : SLUG_PATTERN.test(doc)
        ? { state: "loading" }
        : { state: "unknown" }
  );
  const [library, setLibrary] = useState<DocInfo[] | null>(null);
  const { messages, sendMessage, regenerate, stop, setMessages, clearError, status, error } =
    useChat();
  const isLoading = status === "submitted" || status === "streaming";
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // One fetch of the document list serves both the library panel and ?doc=.
  // An unknown slug is shown, never a silent fallback; a failed lookup leaves
  // the chat unfocused and the library hidden.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/docs")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DocInfo[]>;
      })
      .then((docs) => {
        if (cancelled) return;
        setLibrary(docs);
        if (doc === null || !SLUG_PATTERN.test(doc)) return;
        const found = docs.find((d) => d.slug === doc);
        setFocus(found ? { state: "focused", doc: found } : { state: "unknown" });
      })
      .catch(() => {
        if (!cancelled && doc !== null && SLUG_PATTERN.test(doc))
          setFocus({ state: "unavailable" });
      });
    return () => {
      cancelled = true;
    };
  }, [doc]);

  const focusedDoc = focus.state === "focused" ? focus.doc : null;
  const started = messages.length > 0;
  const requestOptions = focusedDoc ? { body: { doc: focusedDoc.slug } } : undefined;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  function focusOn(next: DocInfo | null) {
    setFocus(next ? { state: "focused", doc: next } : { state: "none" });
    setDocParam(next?.slug ?? null);
    inputRef.current?.focus();
  }

  function suggest(q: string) {
    setInput(q);
    inputRef.current?.focus();
  }

  function startOver() {
    if (isLoading) stop();
    clearError();
    setMessages([]);
    setInput("");
    inputRef.current?.focus();
  }

  return (
    <div className="flex flex-col w-full max-w-[1000px] mx-auto h-dvh px-4 py-4 sm:px-5 sm:py-6">
      {/* Header: full introduction until the conversation starts, then one line */}
      <header
        className={`bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl shadow-md ${
          started ? "mb-3 px-4 py-2.5 sm:px-5" : "mb-5 p-5 sm:p-6"
        }`}
      >
        {started ? (
          <div className="flex items-center gap-3">
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              Chat with my Research
            </h1>
            <a
              href={SITE_URL}
              className="hidden sm:inline text-sm text-white underline underline-offset-2 decoration-white/60 hover:decoration-white"
            >
              alex.goldhoorn.net
            </a>
            <button
              type="button"
              onClick={startOver}
              className="ml-auto shrink-0 rounded-lg border border-white/70 px-3 py-1.5 text-sm font-medium text-white hover:bg-white hover:text-primary-dark transition-colors cursor-pointer"
            >
              New chat
            </button>
          </div>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Chat with my Research
            </h1>
            <p className="mt-2 max-w-[65ch] text-sm sm:text-base leading-relaxed text-white">
              Ask about my PhD thesis on robots that search for and track
              people, my papers on robot navigation and planning, and my
              articles on LLMs and software. Answers come from the documents
              themselves, with links to the sources.
            </p>
            <a
              href={SITE_URL}
              className="inline-block mt-3 text-sm font-medium text-white underline underline-offset-2 decoration-white/60 hover:decoration-white"
            >
              alex.goldhoorn.net
            </a>
          </>
        )}
      </header>

      {/* Document focus */}
      {focusedDoc && (
        <div className="mb-3 flex items-center gap-2 self-start max-w-full pl-3 pr-1 py-2 text-sm bg-white border border-primary rounded-lg text-text-dark shadow-sm">
          <span className="shrink-0 text-muted">Asking about</span>
          <a
            href={focusedDoc.url}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate font-medium text-primary hover:text-primary-dark underline-offset-2 hover:underline"
          >
            {focusedDoc.title} ({focusedDoc.year})
          </a>
          <button
            type="button"
            onClick={() => focusOn(null)}
            aria-label="Ask the whole library instead"
            title="Ask the whole library instead"
            className={`${closeButton} text-muted hover:text-text-dark hover:bg-page-bg`}
          >
            <CloseIcon />
          </button>
        </div>
      )}
      {(focus.state === "unknown" || focus.state === "unavailable") && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 self-start pl-3 pr-1 py-2 text-sm bg-amber-50 border border-amber-200 rounded-lg text-amber-900"
        >
          <span>
            {focus.state === "unknown"
              ? "That document isn't in the library, so questions go to the whole library."
              : "The document list couldn't be loaded, so questions go to the whole library."}
          </span>
          <button
            type="button"
            onClick={() => focusOn(null)}
            aria-label="Dismiss this notice"
            className={`${closeButton} text-amber-800 hover:text-amber-950 hover:bg-amber-100`}
          >
            <CloseIcon />
          </button>
        </div>
      )}

      {/* Messages */}
      <main
        role="log"
        aria-live="polite"
        aria-busy={isLoading}
        aria-label="Conversation"
        className="flex-1 overflow-y-auto mb-3 space-y-4 pr-1"
      >
        {!started && (
          <div className="space-y-5 pt-2">
            <section aria-labelledby="try-asking">
              <h2 id="try-asking" className="text-sm font-semibold text-muted mb-2">
                Try asking
              </h2>
              <div className="flex flex-wrap gap-2">
                {(focusedDoc ? FOCUSED_SUGGESTIONS : GENERAL_SUGGESTIONS).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => suggest(q)}
                    className="px-3.5 py-2 text-sm text-left bg-white border border-line rounded-lg text-text-dark hover:border-primary hover:text-primary transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </section>

            {library && library.length > 0 && (
              <details className="group rounded-xl border border-line bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-text-dark [&::-webkit-details-marker]:hidden">
                  What&rsquo;s in the library ({library.length} documents)
                  <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 6l4 4 4-4" />
                  </svg>
                </summary>
                <div className="border-t border-line px-4 pb-4 pt-1">
                  <p className="mt-2 text-sm text-muted">
                    Pick one to ask about it directly; answers then draw on that
                    document first.
                  </p>
                  {groupDocs(library).map(([group, items]) => (
                    <section key={group} className="mt-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                        {group}
                      </h3>
                      <ul className="mt-1.5 divide-y divide-line">
                        {items.map((d) => (
                          <li key={d.slug}>
                            <button
                              type="button"
                              onClick={() => focusOn(d)}
                              aria-current={focusedDoc?.slug === d.slug ? "true" : undefined}
                              className="flex w-full items-baseline gap-3 py-2 text-left text-sm text-text-dark hover:text-primary transition-colors cursor-pointer"
                            >
                              <span className="w-10 shrink-0 tabular-nums text-muted">{d.year}</span>
                              <span className="flex-1">{d.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}

        {messages.map((m) => {
          const statuses = m.parts.map(toolStatus).filter((s): s is string => s !== null);
          const text = m.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
          return (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`px-4 py-3 rounded-xl max-w-[85%] shadow-sm border ${
                  m.role === "user"
                    ? "bg-primary text-white border-primary"
                    : "bg-white text-text-dark border-line"
                }`}
              >
                <h2 className="sr-only">{m.role === "user" ? "You asked" : "Answer"}</h2>
                {statuses.length > 0 && (
                  <ul className={`space-y-1 text-xs text-muted ${text ? "mb-2" : ""}`}>
                    {statuses.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                )}
                {text && (
                  <div
                    className={`prose prose-sm max-w-none ${
                      m.role === "user" ? "prose-invert" : ""
                    }`}
                  >
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- keep `node` off the DOM element
                        a: ({ node, ...props }) => (
                          <a
                            {...props}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:text-primary-dark underline-offset-2 hover:underline font-medium transition-colors"
                          />
                        ),
                      }}
                    >
                      {text}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && messages[messages.length - 1]?.role === "user" && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 bg-white px-4 py-3 rounded-xl border border-line text-muted text-sm shadow-sm">
              <Spinner />
              Searching the documents…
            </div>
          </div>
        )}

        {error && (
          <div className="flex justify-start">
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 bg-red-50 px-4 py-3 rounded-xl border border-red-200 text-red-800 text-sm shadow-sm"
            >
              <span>{errorText(error)}</span>
              <button
                type="button"
                onClick={() => regenerate(requestOptions)}
                className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-medium text-red-800 hover:border-red-500 transition-colors cursor-pointer"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isLoading || !input.trim()) return;
          sendMessage({ text: input }, requestOptions);
          setInput("");
        }}
        className="flex gap-2 sm:gap-3"
      >
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <input
          id="question"
          ref={inputRef}
          type="text"
          enterKeyHint="send"
          autoComplete="off"
          className="min-w-0 flex-1 px-3.5 py-3 bg-white border border-gray-300 rounded-xl text-text-dark placeholder:text-muted shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          value={input}
          placeholder={focusedDoc ? "Ask about this document…" : "Ask about my research…"}
          onChange={(e) => setInput(e.target.value)}
          maxLength={MAX_QUESTION_CHARS}
        />
        {isLoading ? (
          <button
            type="button"
            onClick={() => stop()}
            className="shrink-0 px-5 py-3 bg-white text-primary border border-primary font-semibold rounded-xl hover:bg-page-bg transition-colors cursor-pointer"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="shrink-0 px-5 sm:px-6 py-3 bg-primary text-white font-semibold rounded-xl shadow-sm hover:bg-primary-dark disabled:bg-gray-300 disabled:text-gray-600 disabled:shadow-none disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Send
          </button>
        )}
      </form>
      <p className="mt-2 text-xs text-muted">
        Answers are generated from the documents and can be wrong; follow the
        source links to check.
      </p>
    </div>
  );
}
