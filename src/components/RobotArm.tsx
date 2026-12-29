"use client";

import { useEffect, useRef, useState } from "react";
import { label } from "@/components/ui";
import type { Robot } from "@/lib/robot";

/**
 * Hosts the 3D arm (lib/robot.ts) and feeds it the pointer. three.js is loaded
 * after the page is up, so it never delays the first paint. If it cannot load
 * or WebGL is missing, the hero is simply the hero without an arm.
 */
export default function RobotArm() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [playable, setPlayable] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const section = host?.closest("section");
    if (!host || !section) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let robot: Robot | null = null;
    let cancelled = false;
    let inView = true;

    const run = () => robot?.setRunning(inView && !document.hidden);
    const local = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      return [e.clientX - box.left, e.clientY - box.top] as const;
    };
    const onMove = (e: PointerEvent) => e.pointerType === "mouse" && robot?.point(...local(e));
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      if (robot?.poke(...local(e), e.pointerType === "mouse" ? 11 : 24)) return void e.preventDefault();
      if (e.pointerType !== "mouse") robot?.tap(...local(e));
      else if (e.button === 0) {
        e.preventDefault(); // dragging a thing should not select text
        robot?.point(...local(e));
        robot?.press(true);
      }
    };
    const onUp = (e: PointerEvent) => e.pointerType === "mouse" && robot?.press(false);
    const onLeave = () => robot?.leave();
    const onResize = () => robot?.resize();

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      run();
    });

    import("@/lib/robot")
      .then(({ createRobot }) => createRobot(host, { still }))
      .then((made) => {
        if (cancelled) return made.dispose();
        robot = made;
        setPlayable(!still);
        observer.observe(section);
        run();
      })
      .catch(() => {});

    if (!still) {
      section.addEventListener("pointermove", onMove);
      section.addEventListener("pointerdown", onDown);
      section.addEventListener("pointerleave", onLeave);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    }
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", run);
    return () => {
      cancelled = true;
      observer.disconnect();
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerdown", onDown);
      section.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", run);
      robot?.dispose();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div ref={hostRef} className="absolute inset-0" />
      {playable && (
        <p className={`${label} absolute inset-x-0 bottom-4 text-center text-fg`}>
          <span className="pointer-coarse:hidden">(Hold to grab something)</span>
          <span className="hidden pointer-coarse:inline">(Tap to move the arm)</span>
        </p>
      )}
    </div>
  );
}
