"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, ArrowUpRight, Check, Copy, RotateCcw, Square, X } from "lucide-react";
import Answer from "@/components/Answer";
import { label } from "@/components/ui";
import { MAX_QUESTION } from "@/lib/agent-events";
import { projects } from "@/lib/projects";
import { splitNext, type Turn, type useAgent } from "@/lib/use-agent";

const STARTERS = [
  "What is Khangai working on now?",
  "Show me the strongest project",
  "Check the fit for my role",
  "How do I get in touch?",
];

const quiet = "text-muted transition-colors duration-200 hover:text-fg";

/** One line of what the assistant is doing, or did. */
function Step({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <p className={`${label} flex items-center gap-2.5 text-muted`}>
      {done ? (
        <Check size={12} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-live" />
      ) : (
        <span aria-hidden="true" className="mx-0.5 size-2 shrink-0 animate-pulse rounded-full bg-live" />
      )}
      {children}
    </p>
  );
}

function ProjectCard({ id, onOpen }: { id: string; onOpen: (target: string) => void }) {
  const project = projects.find((p) => p.id === id);
  if (!project) return null;
  return (
    <button
      type="button"
      onClick={() => onOpen(id)}
      className="group flex w-full items-center gap-3 border-t border-line py-2.5 text-left last:border-b"
    >
      {project.video && (
        <Image
          src={project.video.poster}
          alt=""
          width={176}
          height={99}
          className="aspect-video w-[72px] shrink-0 border border-line object-cover"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-tight text-fg">{project.title}</span>
        <span className={`${label} mt-1 block text-muted`}>{project.subtitle}</span>
      </span>
      <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-muted transition-colors group-hover:text-fg" />
    </button>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
      className={`${label} ${quiet} flex items-center gap-1.5 py-1`}
    >
      {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** The answer as plain text, for the clipboard. */
const plain = (markdown: string) =>
  markdown
    .replace(/\[([^\]]+)\]\(#[^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/\*\*/g, "");

function TurnView({
  turn,
  last,
  onAsk,
  onRetry,
  onOpen,
}: {
  turn: Turn;
  last: boolean;
  onAsk: (question: string) => void;
  onRetry: () => void;
  onOpen: (target: string) => void;
}) {
  const working = turn.status === "working";
  const parts = turn.parts.map((p) => (p.kind === "text" ? { ...p, ...splitNext(p.text) } : p));
  const text = parts.flatMap((p) => (p.kind === "text" && p.body ? [p.body] : [])).join("\n\n");
  const next = parts.flatMap((p) => (p.kind === "text" ? p.next : []));

  const named = [...new Set([...text.matchAll(/\]\(#([\w-]+)\)/g)].map((m) => m[1]))].filter((id) =>
    projects.some((p) => p.id === id),
  );
  const tail = parts.at(-1);
  // Nothing on screen says it is busy: no words arriving and no step running
  const thinking = working && (!tail || (tail.kind === "step" ? tail.done : !tail.body));

  return (
    <article className={`pb-6 pt-5 ${last ? "min-h-full" : "border-b border-line"}`}>
      <h3 className="mb-4 max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-[17px] font-semibold leading-snug tracking-[-0.01em] text-fg">
        {turn.question}
      </h3>

      <div className="space-y-3">
        {parts.map((part, i) =>
          part.kind === "step" ? (
            <Step key={part.id} done={part.done || !working}>
              {part.label}
            </Step>
          ) : (
            part.body && (
              <Answer key={i} text={part.body} streaming={working && i === parts.length - 1} onOpen={onOpen} />
            )
          ),
        )}
        {thinking && <Step done={false}>Thinking</Step>}
        {turn.status === "stopped" && <p className={`${label} text-dim`}>Stopped</p>}
        {turn.status === "failed" && (
          <p role="alert" className="border-l-2 border-red-400/70 pl-3 text-sm leading-snug text-fg/85">
            {turn.error}
          </p>
        )}
      </div>

      {turn.status === "done" && named.length > 0 && named.length <= 3 && (
        <div className="mt-5">
          {named.map((id) => (
            <ProjectCard key={id} id={id} onOpen={onOpen} />
          ))}
        </div>
      )}

      {!working && (
        <div className="mt-4 flex gap-5">
          {text && <CopyButton text={plain(text)} />}
          {last && turn.status !== "done" && (
            <button
              type="button"
              onClick={onRetry}
              className={`${label} ${quiet} flex items-center gap-1.5 py-1`}
            >
              <RotateCcw size={12} aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      )}

      {last && turn.status === "done" && next.length > 0 && <Questions items={next} onAsk={onAsk} className="mt-5" />}
    </article>
  );
}

function Questions({
  items,
  onAsk,
  className = "",
}: {
  items: string[];
  onAsk: (question: string) => void;
  className?: string;
}) {
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {items.map((q) => (
        <li key={q}>
          <button
            type="button"
            onClick={() => onAsk(q)}
            className="border border-line-strong px-3 py-2 text-left text-[13px] font-medium leading-tight text-fg transition-colors duration-200 hover:bg-fg hover:text-ink"
          >
            {q}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function AskPanel({
  agent,
  compact,
  onExpand,
  onOpen,
  onClose,
}: {
  agent: ReturnType<typeof useAgent>;
  /** Phones: only half the screen, so the page shows above. */
  compact: boolean;
  onExpand: () => void;
  onOpen: (target: string) => void;
  onClose: () => void;
}) {
  const { turns, working, ask, retry, stop, reset } = agent;
  const [draft, setDraft] = useState("");
  const [more, setMore] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  // A mouse means a real keyboard. On a phone, focusing the field would cover the panel with keys.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) field.current?.focus();
    else panel.current?.focus();
  }, []);

  // A new question moves to the top and its answer is written below it, so reading is never interrupted
  const lastId = turns.at(-1)?.id;
  useEffect(() => {
    const box = scroller.current;
    const turn = box?.querySelector("article:last-of-type");
    if (box && turn) box.scrollTop += turn.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }, [lastId]);

  // Offer a way down when the answer runs past the bottom edge
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const measure = () => setMore(box.scrollHeight - box.scrollTop - box.clientHeight > 24);
    measure();
    box.addEventListener("scroll", measure, { passive: true });
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => {
      box.removeEventListener("scroll", measure);
      watch.disconnect();
    };
  }, [turns]);

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  const send = (question: string) => {
    if (working || !question.trim()) return;
    setDraft("");
    onExpand();
    ask(question);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(draft);
    }
  };

  return (
    <motion.div
      ref={panel}
      role="dialog"
      aria-label="Ask about Khangai"
      tabIndex={-1}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-x-0 bottom-0 z-50 flex flex-col border-line-strong bg-ink/[0.996] outline-none transition-[height] duration-500 ease-out sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[min(720px,calc(100dvh-2rem))] sm:w-[440px] sm:border ${
        compact ? "h-[52dvh] border-t" : "h-dvh"
      }`}
    >
      <header className={`${label} flex shrink-0 items-center gap-5 border-b border-line px-5 py-1.5 text-fg`}>
        <p className="mr-auto flex items-center gap-2.5">
          <span aria-hidden="true" className={`size-2 rounded-full bg-live ${working ? "animate-pulse" : ""}`} />
          Ask about Khangai
        </p>
        {turns.length > 0 && (
          <button type="button" onClick={reset} className={`${quiet} py-3 uppercase`}>
            New chat
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Close chat" className={`${quiet} -mr-3 p-3`}>
          <X size={18} />
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          role="log"
          aria-busy={working}
          tabIndex={0}
          className="absolute inset-0 overflow-y-auto overscroll-contain px-5 -outline-offset-2"
        >
          {turns.length === 0 ? (
            <div className="flex min-h-full flex-col justify-end py-5">
              <p className="mb-6 max-w-[17ch] text-[28px] font-medium leading-[1.05] tracking-[-0.03em] text-fg">
                Ask me about the work, or paste a job description.
              </p>
              <Questions items={STARTERS} onAsk={send} />
            </div>
          ) : (
            turns.map((turn, i) => (
              <TurnView
                key={turn.id}
                turn={turn}
                last={i === turns.length - 1}
                onAsk={send}
                onRetry={retry}
                onOpen={onOpen}
              />
            ))
          )}
        </div>
        {more && (
          <button
            type="button"
            onClick={() => scroller.current?.scrollBy({ top: scroller.current.clientHeight * 0.8, behavior: "smooth" })}
            aria-label="Scroll down"
            className="absolute bottom-3 right-4 grid size-9 place-items-center rounded-full border border-line-strong bg-card text-fg transition-colors hover:bg-fg hover:text-ink"
          >
            <ArrowDown size={15} />
          </button>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
        className="flex shrink-0 items-end gap-3 border-t border-line py-3 pl-5 pr-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <textarea
          ref={field}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={onExpand}
          rows={1}
          maxLength={MAX_QUESTION}
          enterKeyHint="send"
          aria-label="Your question"
          placeholder="Ask a question"
          // 16px, or iPhones zoom the page when it is focused
          className="max-h-40 min-w-0 flex-1 resize-none self-center bg-transparent py-1.5 text-base leading-snug text-fg outline-none placeholder:text-dim"
        />
        {working ? (
          <button
            type="button"
            onClick={stop}
            aria-label="Stop"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-fg transition-colors hover:bg-fg hover:text-ink"
          >
            <Square size={12} fill="currentColor" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-fg text-ink transition-opacity disabled:opacity-30"
          >
            <ArrowUp size={17} strokeWidth={2.25} />
          </button>
        )}
      </form>
    </motion.div>
  );
}
