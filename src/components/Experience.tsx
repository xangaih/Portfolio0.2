"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MapPin, Plus } from "lucide-react";
import { Reveal, SectionHeader, container, row, toggleIcon } from "@/components/ui";

const experiences = [
  {
    company: "The Bot Company",
    role: "Research & Development Specialist",
    period: "Sep 2026 — Present",
    location: null,
    highlight: "Building bots",
    tags: [],
  },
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

        <Reveal>
          {experiences.map((exp, i) => {
            const isOpen = open === exp.company;
            const current = exp.period.includes("Present");
            return (
              <div key={exp.company} className={row}>
                <button
                  onClick={() => setOpen(isOpen ? null : exp.company)}
                  aria-expanded={isOpen}
                  aria-controls={`experience-${i}`}
                  className="flex w-full items-center gap-4 py-6 text-left sm:gap-8 sm:py-7"
                >
                  <span className="min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-3 md:grid md:grid-cols-2 md:items-baseline md:gap-8">
                    <span className="block text-xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
                      {exp.company}
                    </span>
                    <span className="mt-1 block text-sm text-muted sm:text-base md:mt-0">{exp.role}</span>
                  </span>
                  <span className="hidden w-44 items-center justify-end gap-2 whitespace-nowrap text-sm text-muted md:flex">
                    {current && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
                    {exp.period}
                  </span>
                  <span className={`${toggleIcon} ${isOpen ? "rotate-45" : ""}`}>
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
                      <div className="max-w-3xl pb-8">
                        <p className="mb-3 text-sm text-dim md:hidden">{exp.period}</p>
                        {exp.highlight && <p className="text-lg text-fg">{exp.highlight}</p>}
                        {exp.location && (
                          <p className="mt-2 flex items-center gap-1.5 text-sm text-dim">
                            <MapPin size={13} />
                            {exp.location}
                          </p>
                        )}
                        {exp.tags.length > 0 && (
                          <p className="mt-4 text-sm leading-relaxed text-muted">{exp.tags.join(" · ")}</p>
                        )}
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
