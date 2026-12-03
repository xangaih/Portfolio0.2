"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

export const container = "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10";
export const card = "rounded-[28px] border border-line bg-card sm:rounded-[36px]";
export const chip =
  "inline-flex items-center rounded-full border border-line bg-card-2 px-3.5 py-1.5 text-sm font-medium text-fg/90 whitespace-nowrap";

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

export function SectionHeader({
  index,
  title,
  meta,
}: {
  index: string;
  title: string;
  meta?: string;
}) {
  return (
    <Reveal className="mb-8 flex items-end justify-between gap-6 sm:mb-10">
      <div>
        <div className="mb-4 flex items-center gap-2.5 text-xs font-medium uppercase tracking-[0.16em] text-muted">
          <span className="size-2 rounded-full bg-accent" />
          {index}
        </div>
        <h2 className="text-4xl font-semibold leading-none tracking-[-0.045em] text-fg sm:text-6xl">
          {title}
        </h2>
      </div>
      {meta && <p className="pb-1 font-mono text-xs text-dim sm:text-sm">{meta}</p>}
    </Reveal>
  );
}

export function PillLink({
  href,
  children,
  variant = "ghost",
  external = false,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "accent" | "ghost" | "dark";
  external?: boolean;
  className?: string;
}) {
  const styles = {
    accent: "bg-accent text-accent-ink hover:brightness-110",
    ghost: "border border-line-strong text-fg hover:border-fg/50",
    dark: "bg-ink text-fg hover:bg-card-2",
  }[variant];
  const chipStyles = {
    accent: "bg-accent-ink text-accent",
    ghost: "bg-fg text-ink",
    dark: "bg-accent text-accent-ink",
  }[variant];

  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`group inline-flex items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 text-sm font-semibold transition-all duration-200 ${styles} ${className}`}
    >
      {children}
      <span
        className={`grid size-9 place-items-center rounded-full transition-transform duration-300 group-hover:rotate-45 ${chipStyles}`}
      >
        <ArrowUpRight size={16} />
      </span>
    </a>
  );
}
