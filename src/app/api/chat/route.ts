import Anthropic from "@anthropic-ai/sdk";
import { AGENT_SYSTEM_PROMPT, CONTACT, repoOf } from "@/lib/agent-context";
import { MAX_QUESTION, type AgentEvent } from "@/lib/agent-events";
import { SECTIONS, isTarget } from "@/lib/navigate";
import { projects } from "@/lib/projects";

export const maxDuration = 60;

// Sanity ceiling for our own past replies, which come back as history.
const MAX_REPLY = 12000;
const MAX_HISTORY = 16;
const MAX_STEPS = 4;
const MAX_README = 14000;

type ChatMessage = { role: "user" | "assistant"; content: string };

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  const { role, content } = value as Record<string, unknown>;
  if (role !== "user" && role !== "assistant") return false;
  if (typeof content !== "string" || content.trim().length === 0) return false;
  return content.length <= (role === "user" ? MAX_QUESTION : MAX_REPLY);
}

// A light brake on one visitor running up the bill. Each server instance keeps its own count.
const WINDOW_MS = 5 * 60_000;
const MAX_PER_WINDOW = 25;
const recent = new Map<string, number[]>();

function tooMany(ip: string) {
  const now = Date.now();
  if (recent.size > 500) {
    for (const [key, times] of recent) if (now - times[times.length - 1] > WINDOW_MS) recent.delete(key);
  }
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) return true;
  recent.set(ip, [...times, now]);
  return false;
}

const withRepo = projects.filter((p) => repoOf(p.id));

const TOOLS: Anthropic.Tool[] = [
  {
    name: "read_repo",
    description:
      "Read the current README of one of Khangai's public project repositories on GitHub. Returns its Markdown text.",
    input_schema: {
      type: "object",
      properties: { project: { type: "string", enum: withRepo.map((p) => p.id) } },
      required: ["project"],
      additionalProperties: false,
    },
  },
  {
    name: "show_on_page",
    description:
      "Scroll the visitor's page to a section, or open a project in the Work section.",
    input_schema: {
      type: "object",
      properties: { target: { type: "string", enum: [...SECTIONS, ...projects.map((p) => p.id)] } },
      required: ["target"],
      additionalProperties: false,
    },
  },
];

const titleOf = (id: string) => projects.find((p) => p.id === id)?.title;

async function readRepo(id: string, signal: AbortSignal) {
  const res = await fetch(`https://raw.githubusercontent.com/${repoOf(id)}/HEAD/README.md`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`README returned ${res.status}`);
  const text = await res.text();
  return text.length > MAX_README ? `${text.slice(0, MAX_README)}\n\n[README cut off here]` : text;
}

async function runTool(
  call: Anthropic.ToolUseBlock,
  send: (event: AgentEvent) => void,
  signal: AbortSignal,
): Promise<Anthropic.ToolResultBlockParam> {
  const input = (call.input ?? {}) as Record<string, unknown>;
  const result = (content: string, is_error = false): Anthropic.ToolResultBlockParam => ({
    type: "tool_result",
    tool_use_id: call.id,
    content,
    is_error,
  });

  if (call.name === "show_on_page" && typeof input.target === "string" && isTarget(input.target)) {
    const { target } = input;
    const name = titleOf(target) ?? target[0].toUpperCase() + target.slice(1);
    send({ type: "step", id: call.id, label: `Opened ${name}`, done: true });
    send({ type: "show", target });
    return result(`The page now shows ${name}. The visitor can see it now. Call it 'on the page'; where it sits next to the chat depends on their screen.`);
  }

  if (call.name === "read_repo" && typeof input.project === "string" && repoOf(input.project)) {
    const title = titleOf(input.project);
    send({ type: "step", id: call.id, label: `Reading the ${title} repo`, done: false });
    try {
      const readme = await readRepo(input.project, signal);
      send({ type: "step", id: call.id, label: `Read the ${title} repo`, done: true });
      return result(readme);
    } catch (error) {
      signal.throwIfAborted();
      console.error("read_repo failed:", input.project, error);
      send({ type: "step", id: call.id, label: `Couldn't reach the ${title} repo`, done: true });
      return result("The README could not be loaded. Answer from the facts you have and link the repository.", true);
    }
  }

  return result("Unknown tool or argument.", true);
}

/** Runs the model, and any tools it asks for, until it has finished its answer. */
async function answer(
  client: Anthropic,
  messages: Anthropic.MessageParam[],
  send: (event: AgentEvent) => void,
  signal: AbortSignal,
) {
  const today = new Date().toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Los_Angeles" });
  for (let step = 0; step <= MAX_STEPS; step++) {
    const stream = client.messages.stream(
      {
        model: "claude-opus-5",
        max_tokens: 4096,
        output_config: { effort: "low" },
        system: [
          { type: "text", text: AGENT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
          { type: "text", text: `Today is ${today}.` },
        ],
        tools: TOOLS,
        // The last round has to end in words
        tool_choice: { type: step === MAX_STEPS ? "none" : "auto" },
        messages,
      },
      { signal },
    );
    stream.on("text", (text) => send({ type: "text", text }));
    const message = await stream.finalMessage();

    if (message.stop_reason === "refusal") {
      send({ type: "error", message: "I can't help with that one. Try asking about Khangai's work." });
      return;
    }
    if (message.stop_reason !== "tool_use") {
      if (!message.content.some((b) => b.type === "text" && b.text.trim())) {
        send({ type: "error", message: "I came back empty-handed there. Please try again." });
      }
      return;
    }

    const calls = message.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    const results = await Promise.all(calls.map((call) => runTool(call, send, signal)));
    messages.push({ role: "assistant", content: message.content }, { role: "user", content: results });
  }
}

function describe(error: unknown) {
  if (error instanceof Anthropic.RateLimitError) {
    return "Getting a lot of questions right now. Please try again in a moment.";
  }
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    console.error("Anthropic rejected the API key:", error.message);
    return `The assistant isn't set up correctly right now. Please email ${CONTACT.email} instead.`;
  }
  if (error instanceof Anthropic.APIError) {
    console.error("Anthropic API error:", error.status, error.message);
  } else {
    console.error("Unexpected chat error:", error);
  }
  return "Something broke on my side. Please try again.";
}

const fail = (message: string, status: number) => Response.json({ error: message }, { status });

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { messages?: unknown } | null;
  const sent = body?.messages;
  if (!Array.isArray(sent) || sent.length === 0 || !sent.every(isChatMessage)) {
    return fail(`Questions can be up to ${MAX_QUESTION} characters.`, 400);
  }

  let history = (sent as ChatMessage[]).slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content }));
  history = history.slice(history.findIndex((m) => m.role === "user"));
  if (history.at(-1)?.role !== "user") return fail("The last message must be a question.", 400);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("ANTHROPIC_API_KEY is not set.");
    return fail(`The assistant isn't set up yet. Please email ${CONTACT.email} instead.`, 503);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (tooMany(ip)) return fail("That's a lot of questions at once. Give it a few minutes and try again.", 429);

  const workspaceId = process.env.ANTHROPIC_WORKSPACE_ID;
  const client = new Anthropic({
    apiKey,
    // Identity-linked API keys require this header on every request.
    defaultHeaders: workspaceId ? { "anthropic-workspace-id": workspaceId } : undefined,
  });

  // One JSON event per line. The visitor pressing stop, or leaving, ends the model call too.
  const gone = new AbortController();
  const signal = AbortSignal.any([gone.signal, request.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AgentEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await answer(client, history, send, signal);
        send({ type: "done" });
      } catch (error) {
        if (!signal.aborted) send({ type: "error", message: describe(error) });
      } finally {
        if (!gone.signal.aborted) controller.close();
      }
    },
    cancel() {
      gone.abort();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
