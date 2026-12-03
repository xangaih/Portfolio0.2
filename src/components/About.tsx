"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { GraduationCap, MapPin, Award, Minus, Plus } from "lucide-react";
import { Reveal, SectionHeader, card, container } from "@/components/ui";

const stats = [
  { value: "3+", label: "Years Building" },
  { value: "3", label: "Internships" },
  { value: "35%", label: "Workflow Reduction" },
  { value: "Dean's List", label: "3× Honoree" },
];

const facts = [
  { icon: GraduationCap, text: "DePauw University · CS / Data Science" },
  { icon: MapPin, text: "San Francisco, CA" },
  { icon: Award, text: "Salesforce Dev I (In Progress)" },
];

export default function About() {
  const [open, setOpen] = useState(false);

  return (
    <section id="about" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="01" title="About Me" />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
          <Reveal className={`${card} flex flex-col p-7 sm:p-10 lg:col-span-7 lg:p-12`}>
            <p className="text-2xl font-medium leading-[1.2] tracking-[-0.025em] text-fg sm:text-[2rem]">
              I&apos;m a Computer Science &amp; Data Science graduate of{" "}
              <span className="text-accent">DePauw University</span> (May 2026).{" "}
              <span className="text-muted">
                I care deeply about writing software that solves real problems — the kind that ships fast,
                holds up in production, and scales.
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
                  <div className="grid gap-6 pt-8 text-base leading-relaxed text-muted sm:grid-cols-2 sm:gap-8">
                    <p>
                      Across internships at Rayca Precision and TechPoint, I&apos;ve cut manual workflows by
                      35%, improved system reliability by 30%, and shipped high-impact features end-to-end. I
                      thrive in fast-moving environments where ownership and craft matter equally.
                    </p>
                    <p>
                      Now a Research &amp; Development Specialist in San Francisco, after building RAG
                      pipelines and backend infrastructure as a Junior Software Engineer at Hotbox. Pursuing my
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
              className="mt-8 inline-flex items-center gap-2 self-start text-sm font-semibold text-fg transition-colors hover:text-accent"
            >
              <span className="grid size-7 place-items-center rounded-full border border-line-strong">
                {open ? <Minus size={14} /> : <Plus size={14} />}
              </span>
              {open ? "Show less" : "More about me"}
            </button>

            <div className="mt-10 flex flex-wrap gap-2 lg:mt-auto lg:pt-10">
              {facts.map(({ icon: Icon, text }) => (
                <div
                  key={text}
                  className="flex items-center gap-2 rounded-full border border-line bg-card-2 px-3.5 py-2 text-sm text-fg/90"
                >
                  <Icon size={14} className="shrink-0 text-accent" />
                  {text}
                </div>
              ))}
            </div>
          </Reveal>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-5">
            {stats.map(({ value, label }, i) => (
              <Reveal
                key={label}
                delay={0.08 * (i + 1)}
                className={`${card} flex min-h-36 flex-col justify-end p-6 transition-colors duration-300 hover:border-fg sm:min-h-48 sm:p-8`}
              >
                <p className="mb-2 text-3xl font-semibold leading-none tracking-[-0.045em] text-fg sm:text-5xl">
                  {value}
                </p>
                <p className="text-sm text-muted">{label}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
