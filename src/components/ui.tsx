"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { motion, MotionConfig, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

export const container = "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10";
export const row = "group border-t border-line-strong last:border-b";
export const toggleIcon =
  "grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-fg transition-all duration-300 group-hover:border-fg";

/** Honors the visitor's reduced-motion setting for every animation below it. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Pulls its child a little toward the cursor while hovered. */
export function Magnetic({
  children,
  strength = 0.3,
  className = "inline-block",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 16, mass: 0.4 });

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || e.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((e.clientX - (rect.left + rect.width / 2)) * strength);
    y.set((e.clientY - (rect.top + rect.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeader({ index, title }: { index: string; title: string }) {
  return (
    <Reveal className="mb-8 sm:mb-10">
      <div className="mb-4 flex items-center gap-2.5 font-mono text-xs text-muted">
        <span className="size-2 rounded-full bg-accent" />
        {index}
      </div>
      <h2 className="text-4xl font-semibold leading-none tracking-[-0.04em] text-fg sm:text-6xl">{title}</h2>
    </Reveal>
  );
}

export function PillLink({
  href,
  children,
  variant = "ghost",
  external = false,
}: {
  href: string;
  children: ReactNode;
  variant?: "solid" | "ghost" | "accent";
  external?: boolean;
}) {
  const styles = {
    solid: "bg-fg text-ink",
    ghost: "border border-line-strong bg-card text-fg hover:border-fg",
    accent: "bg-accent text-accent-ink",
  }[variant];
  const chipStyles = {
    solid: "bg-accent text-accent-ink",
    ghost: "bg-fg text-ink",
    accent: "bg-accent-ink text-accent",
  }[variant];

  return (
    <Magnetic>
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className={`group inline-flex items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 text-sm font-semibold transition-colors duration-200 ${styles}`}
      >
        {children}
        <span
          className={`grid size-9 place-items-center rounded-full transition-transform duration-300 group-hover:rotate-45 ${chipStyles}`}
        >
          <ArrowUpRight size={16} />
        </span>
      </a>
    </Magnetic>
  );
}
