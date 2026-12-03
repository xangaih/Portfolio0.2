"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MapPin, Plus } from "lucide-react";
import { Reveal, SectionHeader, card, chip, container } from "@/components/ui";

const experiences = [
  {
    company: "Hotbox",
    role: "Junior Software Engineer",
    period: "Jul 2026 — Oct 2026",
    location: null,
    highlight: null,
    tags: [
      "RAG Pipelines",
      "Python",
      "FastAPI",
      "PostgreSQL",
      "FAISS",
      "LangGraph",
      "Supabase",
      "Pydantic",
      "Node.js",
      "Slack API",
      "AWS (EC2, S3, SQS, ECS)",
      "Docker",
      "Kubernetes",
      "Terraform",
      "Redis",
      "CI/CD (GitHub Actions, pytest)",
      "Datadog",
    ],
  },
  {
    company: "Rayca Precision",
    role: "Software Engineer Intern",
    period: "Nov 2024 — Feb 2025",
    location: "San Francisco, CA",
    highlight: "Cut manual workflows by 35% · Improved system reliability by 30%",
    tags: ["Python", "REST APIs", "pytest", "CI/CD", "Unix/Linux"],
  },
  {
    company: "TechPoint",
    role: "Xplore Program · Software Engineer",
    period: "Jun 2024 — Jul 2024",
    location: "Indianapolis, IN",
    highlight: "Boosted engagement 40% · Cut release cycles by 25%",
    tags: ["JavaScript", "Python", "Git", "CI/CD", "Agile"],
  },
  {
    company: "Digital Consulting LLC",
    role: "Software Engineer Intern",
    period: "Nov 2021 — Jan 2022",
    location: "Remote",
    highlight: "Improved throughput by 28% · Reduced system overhead by 22%",
    tags: ["Python", "C++", "SQL", "PostgreSQL", "MongoDB"],
  },
];

export default function Experience() {
  // The current role starts open
  const [open, setOpen] = useState<string | null>(experiences[0].company);

  return (
    <section id="experience" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="02" title="Experience" />

        <Reveal className={`${card} overflow-hidden`}>
          {experiences.map((exp, i) => {
            const isOpen = open === exp.company;
            const current = exp.period.includes("Present");
            return (
              <div key={exp.company} className="group border-b border-line last:border-b-0">
                <button
                  onClick={() => setOpen(isOpen ? null : exp.company)}
                  aria-expanded={isOpen}
                  aria-controls={`experience-${i}`}
                  className="flex w-full items-center gap-4 px-6 py-6 text-left transition-colors duration-300 hover:bg-card-2 sm:gap-8 sm:px-10 sm:py-8"
                >
                  <span className="hidden w-8 font-mono text-xs text-dim sm:block">0{i + 1}</span>
                  <span className="min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-2">
                    <span className="block text-xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
                      {exp.company}
                    </span>
                    <span className="mt-1 block text-sm text-muted sm:text-base">{exp.role}</span>
                  </span>
                  <span className="hidden items-center gap-2 whitespace-nowrap text-sm text-muted md:flex">
                    {current && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
                    {exp.period}
                  </span>
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-fg transition-transform duration-300 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    <Plus size={16} />
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`experience-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-8 sm:px-10 sm:pb-10 sm:pl-[6.5rem]">
                        <p className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-dim">
                          <span className="md:hidden">{exp.period}</span>
                          {exp.location && (
                            <span className="flex items-center gap-1.5">
                              <MapPin size={13} />
                              {exp.location}
                            </span>
                          )}
                        </p>

                        {exp.highlight && (
                          <ul className="mb-6 flex flex-col gap-2">
                            {exp.highlight.split(" · ").map((line) => (
                              <li key={line} className="flex items-start gap-2.5 text-base leading-snug text-fg">
                                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                                {line}
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex flex-wrap gap-2">
                          {exp.tags.map((tag) => (
                            <span key={tag} className={chip}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
