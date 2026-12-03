"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { container, display, label } from "@/components/ui";

const WORDS = ["KHANGAI", "ENKHBAT"];
const REACH = 300; // px around the cursor that pushes letters
const PUSH = 46; // max px a letter moves

type Spring = { x: number; y: number; vx: number; vy: number };

export default function Hero() {
  const letters = useRef<(HTMLSpanElement | null)[]>([]);

  // Letters lean away from the cursor and spring back (mouse only)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const springs: Spring[] = letters.current.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    const mouse = { x: -9999, y: -9999 };
    let centers: { x: number; y: number }[] = [];
    let frame = 0;

    const measure = () => {
      centers = letters.current.map((el, i) => {
        if (!el) return { x: 0, y: 0 };
        const r = el.getBoundingClientRect();
        // Remove the current offset so the resting position is measured
        return { x: r.left + r.width / 2 - springs[i].x, y: r.top + r.height / 2 - springs[i].y + window.scrollY };
      });
    };

    const tick = () => {
      frame = 0;
      let moving = false;
      springs.forEach((s, i) => {
        const el = letters.current[i];
        if (!el) return;
        const dx = centers[i].x - mouse.x;
        const dy = centers[i].y - window.scrollY - mouse.y;
        const dist = Math.hypot(dx, dy);
        const pull = dist < REACH ? (1 - dist / REACH) ** 2 : 0;
        const tx = dist > 0 ? (dx / dist) * pull * PUSH : 0;
        const ty = dist > 0 ? (dy / dist) * pull * PUSH : 0;
        s.vx = (s.vx + (tx - s.x) * 0.09) * 0.8;
        s.vy = (s.vy + (ty - s.y) * 0.09) * 0.8;
        s.x += s.vx;
        s.y += s.vy;
        el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)`;
        if (Math.abs(s.vx) + Math.abs(s.vy) > 0.02 || Math.abs(tx - s.x) + Math.abs(ty - s.y) > 0.05) moving = true;
      });
      if (moving) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      wake();
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
      wake();
    };

    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  let index = 0;

  return (
    <section id="hero" className={`${container} relative flex min-h-svh flex-col justify-center overflow-hidden`}>
      {/* Rough printed-ink edge used by .ink */}
      <svg aria-hidden="true" className="absolute size-0">
        <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <motion.h1
        aria-label="Khangai Enkhbat"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className={`${display} flex flex-col text-[18.6vw] text-fg lg:flex-row lg:justify-between lg:gap-[0.34em] lg:text-[10.1vw]`}
      >
        {WORDS.map((word) => (
          <span key={word} aria-hidden="true" className="flex justify-between lg:flex-1">
            {word.split("").map((letter) => {
              const i = index++;
              return (
                <span
                  key={i}
                  ref={(el) => {
                    letters.current[i] = el;
                  }}
                  className="ink inline-block will-change-transform"
                >
                  {letter}
                </span>
              );
            })}
          </span>
        ))}
      </motion.h1>

      <div className={`${label} absolute inset-x-4 bottom-4 flex justify-between text-fg sm:inset-x-6`}>
        <span>(Scroll)</span>
      </div>
    </section>
  );
}
