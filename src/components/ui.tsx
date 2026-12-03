"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";

export const container = "w-full px-4 sm:px-6";
/** Tiny uppercase text used for all supporting copy. */
export const label = "text-[11px] font-semibold uppercase leading-[1.25] tracking-[0.01em]";
export const display = "font-extrabold uppercase leading-[0.86] tracking-[-0.035em]";
export const textLink = "transition-colors duration-200 hover:text-accent";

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

/** Section opener: index on the left, title beside it. */
export function SectionHeader({ index, title }: { index: string; title: string }) {
  return (
    <div className={`${label} mb-10 grid grid-cols-4 gap-x-4 text-fg sm:mb-16`}>
      <span className="text-muted">/{index}</span>
      <h2>{title}</h2>
    </div>
  );
}
