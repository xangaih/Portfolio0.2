"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";

export const container = "mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-12";
export const label = "text-sm text-muted";
export const textLink =
  "underline decoration-line-strong underline-offset-4 transition-colors duration-200 hover:text-accent hover:decoration-accent";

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
