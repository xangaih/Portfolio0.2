"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

const GAP = 26; // distance between dots
const RADIUS = 150; // how far the cursor reaches
const PUSH = 2.4; // how hard dots are pushed away
const SPRING = 0.06;
const FRICTION = 0.84;

type Dot = { x: number; y: number; ox: number; oy: number; vx: number; vy: number };

/**
 * Background dot grid that parts around the cursor and springs back, plus a
 * small dot that trails the cursor and grows over links and buttons.
 * Mouse only: touch screens and reduced-motion visitors get the static grid.
 */
export default function CursorField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 380, damping: 32, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 380, damping: 32, mass: 0.6 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--color-accent").trim() || "#f04e1f";

    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    const mouse = { x: -9999, y: -9999 };

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots = [];
      const offsetX = (width % GAP) / 2;
      const offsetY = (height % GAP) / 2;
      for (let py = offsetY; py < height; py += GAP) {
        for (let px = offsetX; px < width; px += GAP) {
          dots.push({ x: px, y: py, ox: 0, oy: 0, vx: 0, vy: 0 });
        }
      }
    };

    const draw = () => {
      frame = 0;
      ctx.clearRect(0, 0, width, height);
      let moving = false;

      // Resting dots in one batch
      ctx.fillStyle = "rgb(22 22 21 / 0.16)";
      ctx.beginPath();
      const near: [Dot, number][] = [];

      for (const dot of dots) {
        const dx = dot.x + dot.ox - mouse.x;
        const dy = dot.y + dot.oy - mouse.y;
        const dist = Math.hypot(dx, dy);
        const pull = dist < RADIUS ? 1 - dist / RADIUS : 0;

        if (pull > 0 && dist > 0.001) {
          const force = pull * pull * PUSH;
          dot.vx += (dx / dist) * force;
          dot.vy += (dy / dist) * force;
        }
        dot.vx = (dot.vx - dot.ox * SPRING) * FRICTION;
        dot.vy = (dot.vy - dot.oy * SPRING) * FRICTION;
        dot.ox += dot.vx;
        dot.oy += dot.vy;

        const displaced = Math.abs(dot.ox) + Math.abs(dot.oy);
        if (displaced > 0.05 || Math.abs(dot.vx) + Math.abs(dot.vy) > 0.05) moving = true;

        const glow = Math.max(pull, Math.min(displaced / 24, 1));
        if (glow > 0.02) {
          near.push([dot, glow]);
        } else {
          ctx.moveTo(dot.x + 1, dot.y);
          ctx.arc(dot.x, dot.y, 1, 0, Math.PI * 2);
        }
      }
      ctx.fill();

      // Dots near the cursor: bigger and tinted with the accent
      ctx.fillStyle = accent;
      for (const [dot, glow] of near) {
        ctx.globalAlpha = 0.25 + glow * 0.75;
        ctx.beginPath();
        ctx.arc(dot.x + dot.ox, dot.y + dot.oy, 1 + glow * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (moving) frame = requestAnimationFrame(draw);
    };

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
      setHovering(!!(e.target as Element | null)?.closest?.("a, button, [data-cursor]"));
      if (reduceMotion) return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      wake();
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
      setVisible(false);
      wake();
    };
    const onResize = () => {
      build();
      wake();
    };

    build();
    wake();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [x, y]);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 size-full" />
      <motion.div
        aria-hidden="true"
        style={{ x: sx, y: sy }}
        className="pointer-events-none fixed left-0 top-0 z-[70] mix-blend-difference"
      >
        <motion.div
          animate={{ scale: visible ? (hovering ? 2.5 : 1) : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="-ml-2 -mt-2 size-4 rounded-full bg-white"
        />
      </motion.div>
    </>
  );
}
