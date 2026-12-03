"use client";

import { motion } from "framer-motion";
import { container } from "@/components/ui";

const ease = [0.22, 1, 0.36, 1] as const;

function RisingWord({ word, delay, className = "" }: { word: string; delay: number; className?: string }) {
  return (
    <span className={`-mb-[0.2em] inline-block overflow-hidden pb-[0.2em] align-bottom ${className}`}>
      {word.split("").map((letter, i) => (
        <motion.span
          key={i}
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          transition={{ duration: 0.9, delay: delay + i * 0.035, ease }}
          className="inline-block"
        >
          {letter}
        </motion.span>
      ))}
    </span>
  );
}

export default function Hero() {
  return (
    <section id="hero" className="flex min-h-svh flex-col justify-end pb-24 pt-28">
      <div className={container}>
        <h1
          aria-label="Khangai Enkhbat"
          className="text-[clamp(3.6rem,15.5vw,15rem)] font-semibold leading-[0.92] tracking-[-0.06em] text-fg"
        >
          <span aria-hidden="true">
            <RisingWord word="Khangai" delay={0.15} />
            <br />
            <RisingWord word="Enkhbat" delay={0.3} className="text-muted" />
          </span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.75, ease }}
          className="mt-8 max-w-xl text-lg leading-snug text-fg sm:mt-10 sm:text-2xl"
        >
          Software engineer building AI systems.{" "}
          <span className="text-muted">R&amp;D at The Bot Company, San Francisco.</span>
        </motion.p>
      </div>
    </section>
  );
}
