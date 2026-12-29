import { projects } from "@/lib/projects";

/** Fired on window to open a project in the Work section. */
export const SHOW_EVENT = "portfolio:show";

export const SECTIONS = ["about", "experience", "work", "contact"] as const;

const isProject = (target: string) => projects.some((p) => p.id === target);

export const isTarget = (target: string) =>
  isProject(target) || (SECTIONS as readonly string[]).includes(target);

const GLIDE_MS = 900;
const SETTLE_MS = 600; // rows open and sections slide in on the way, so keep aiming a little longer
let cancelGlide = () => {};

/**
 * Scrolls the page to an element. The browser's own smooth scrolling gives up when the page
 * changes under it, which it does here: the assistant is still writing its answer.
 */
export function glideTo(el: HTMLElement) {
  cancelGlide();
  const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const from = window.scrollY;
  let start = 0;
  let frame = 0;

  const step = (now: number) => {
    start ||= now;
    const t = instant ? 1 : Math.min(1, (now - start) / GLIDE_MS);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const top = el.getBoundingClientRect().top + window.scrollY - margin;
    window.scrollTo({ top: from + (top - from) * eased, behavior: "instant" });
    if (now - start < GLIDE_MS + SETTLE_MS) frame = requestAnimationFrame(step);
    else cancelGlide();
  };

  // The visitor scrolling always wins
  cancelGlide = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("wheel", cancelGlide);
    window.removeEventListener("touchmove", cancelGlide);
    cancelGlide = () => {};
  };
  window.addEventListener("wheel", cancelGlide, { passive: true });
  window.addEventListener("touchmove", cancelGlide, { passive: true });
  frame = requestAnimationFrame(step);
}

/** Scrolls the page to a section, or opens a project in the Work section. */
export function show(target: string) {
  if (isProject(target)) window.dispatchEvent(new CustomEvent(SHOW_EVENT, { detail: { id: target } }));
  else {
    const section = document.getElementById(target);
    if (section) glideTo(section);
  }
}
