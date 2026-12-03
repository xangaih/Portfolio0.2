"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { Reveal, SectionHeader, container } from "@/components/ui";

const stats = [
  { value: "3+", label: "Years Building" },
  { value: "3", label: "Internships" },
  { value: "35%", label: "Workflow Reduction" },
  { value: "Dean's List", label: "3× Honoree" },
];

const facts = ["DePauw University · CS / Data Science", "San Francisco, CA", "Salesforce Dev I (In Progress)"];

export default function About() {
  const [open, setOpen] = useState(false);

  return (
    <section id="about" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="01" title="About Me" />

        <Reveal className="max-w-5xl">
          <p className="text-2xl font-medium leading-[1.2] tracking-[-0.025em] text-fg sm:text-[2.5rem]">
            I&apos;m a Computer Science &amp; Data Science graduate of DePauw University (May 2026).{" "}
            <span className="text-muted">
              I care deeply about writing software that solves real problems — the kind that ships fast, holds
              up in production, and scales.
            </span>
          </p>

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                id="about-more"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="grid max-w-4xl gap-6 pt-8 text-base leading-relaxed text-muted sm:grid-cols-2 sm:gap-10">
                  <p>
                    Across internships at Rayca Precision and TechPoint, I&apos;ve cut manual workflows by 35%,
                    improved system reliability by 30%, and shipped high-impact features end-to-end. I thrive
                    in fast-moving environments where ownership and craft matter equally.
                  </p>
                  <p>
                    Now a Research &amp; Development Specialist at The Bot Company in San Francisco, building
                    bots, after building RAG pipelines and backend infrastructure at Hotbox. Pursuing my
                    Salesforce Platform Developer I certification alongside it.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="about-more"
            className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-fg transition-colors hover:text-accent"
          >
            <span className="grid size-7 place-items-center rounded-full border border-line-strong">
              {open ? <Minus size={14} /> : <Plus size={14} />}
            </span>
            {open ? "Show less" : "More about me"}
          </button>
        </Reveal>

        <Reveal className="mt-14 grid grid-cols-2 gap-y-8 border-t border-line-strong pt-8 sm:mt-20 lg:grid-cols-4">
          {stats.map(({ value, label }) => (
            <div key={label}>
              <p className="mb-2 text-3xl font-semibold leading-none tracking-[-0.045em] text-fg sm:text-5xl">
                {value}
              </p>
              <p className="text-sm text-muted">{label}</p>
            </div>
          ))}
        </Reveal>

        <Reveal className="mt-10 flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted">
          {facts.map((fact) => (
            <span key={fact} className="flex items-center gap-2.5">
              <span className="size-1.5 rounded-full bg-accent" />
              {fact}
            </span>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
