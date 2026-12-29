/** Longest question a visitor can send. Long enough to paste a job description. */
export const MAX_QUESTION = 6000;

/** What /api/chat streams back, one JSON object per line. */
export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "step"; id: string; label: string; done: boolean }
  | { type: "show"; target: string }
  | { type: "error"; message: string }
  | { type: "done" };
