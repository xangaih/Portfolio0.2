import { projects } from "@/lib/projects";

/** Fired on window to open a project in the Work section. */
export const SHOW_EVENT = "portfolio:show";

export const SECTIONS = ["about", "experience", "work", "contact"] as const;

const isProject = (target: string) => projects.some((p) => p.id === target);

export const isTarget = (target: string) =>
  isProject(target) || (SECTIONS as readonly string[]).includes(target);

/** Scrolls the page to a section, or opens a project in the Work section. */
export function show(target: string) {
  if (isProject(target)) window.dispatchEvent(new CustomEvent(SHOW_EVENT, { detail: { id: target } }));
  else document.getElementById(target)?.scrollIntoView();
}
