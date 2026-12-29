"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentEvent } from "@/lib/agent-events";
import { show } from "@/lib/navigate";

export type Part = { kind: "text"; text: string } | { kind: "step"; id: string; label: string; done: boolean };

export type Turn = {
  id: number;
  question: string;
  parts: Part[];
  status: "working" | "done" | "stopped" | "failed";
  error?: string;
};

const LOST = "Lost the connection. Check your internet and try again.";

/** Everything the assistant wrote in a turn, as it wrote it. */
const written = (turn: Turn) =>
  turn.parts
    .flatMap((p) => (p.kind === "text" ? [p.text] : []))
    .join("\n\n")
    .trim();

/** The assistant ends with <next>One? | Two?</next>. This splits that off, also while it is still arriving. */
export function splitNext(text: string): { body: string; next: string[] } {
  const at = text.indexOf("<next>");
  if (at >= 0) {
    const next = text
      .slice(at + 6)
      .replace(/<\/?n?e?x?t?>?[^|]*$/, "")
      .split("|")
      .map((q) => q.trim())
      .filter((q) => q.length > 0 && q.length <= 90)
      .slice(0, 2);
    return { body: text.slice(0, at).trimEnd(), next };
  }
  return { body: text.replace(/<(n(e(x(t)?)?)?)?$/, "").trimEnd(), next: [] };
}

function apply(turn: Turn, event: AgentEvent): Turn {
  switch (event.type) {
    case "text": {
      const last = turn.parts.at(-1);
      if (last?.kind === "text") {
        return { ...turn, parts: [...turn.parts.slice(0, -1), { ...last, text: last.text + event.text }] };
      }
      return { ...turn, parts: [...turn.parts, { kind: "text", text: event.text }] };
    }
    case "step": {
      const step: Part = { kind: "step", id: event.id, label: event.label, done: event.done };
      const known = turn.parts.some((p) => p.kind === "step" && p.id === event.id);
      return {
        ...turn,
        parts: known
          ? turn.parts.map((p) => (p.kind === "step" && p.id === event.id ? step : p))
          : [...turn.parts, step],
      };
    }
    case "error":
      return { ...turn, status: "failed", error: event.message };
    case "done":
      return turn.status === "working" ? { ...turn, status: "done" } : turn;
    default:
      return turn;
  }
}

export function useAgent(onShow: () => void) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const running = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  const working = turns.at(-1)?.status === "working";

  const stop = useCallback(() => running.current?.abort(), []);
  useEffect(() => stop, [stop]);

  async function run(question: string, before: Turn[]) {
    const id = nextId.current++;
    const abort = new AbortController();
    running.current = abort;
    setTurns([...before, { id, question, parts: [], status: "working" }]);

    const change = (fn: (turn: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));
    const failed = (message: string) => change((t) => ({ ...t, status: "failed", error: message }));

    // Events that arrive together are drawn together
    let queue: AgentEvent[] = [];
    let timer = 0;
    const flush = () => {
      clearTimeout(timer);
      timer = 0;
      const events = queue;
      queue = [];
      if (events.length) change((t) => events.reduce(apply, t));
    };

    try {
      const history = before.flatMap((t) => {
        const reply = written(t);
        return reply
          ? [
              { role: "user", content: t.question },
              { role: "assistant", content: reply },
            ]
          : [];
      });
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...history, { role: "user", content: question }] }),
        signal: abort.signal,
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        failed(data?.error ?? "Something broke on my side. Please try again.");
        return;
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      let finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event = JSON.parse(line) as AgentEvent;
          if (event.type === "done" || event.type === "error") finished = true;
          if (event.type === "show") {
            onShow();
            show(event.target);
          } else queue.push(event);
        }
        if (!timer) timer = window.setTimeout(flush, 32);
      }
      flush();
      if (!finished) failed(LOST);
    } catch {
      flush();
      if (abort.signal.aborted) change((t) => ({ ...t, status: "stopped" }));
      else failed(LOST);
    } finally {
      if (running.current === abort) running.current = null;
    }
  }

  const ask = (question: string) => {
    const text = question.trim();
    if (text && !working) run(text, turns);
  };
  const retry = () => {
    const last = turns.at(-1);
    if (last && !working) run(last.question, turns.slice(0, -1));
  };
  const reset = () => {
    stop();
    setTurns([]);
  };

  return { turns, working, ask, retry, stop, reset };
}
