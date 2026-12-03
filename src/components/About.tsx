"use client";

import type { ReactNode } from "react";
import { Reveal, container, label } from "@/components/ui";

const experiences = [
  {
    company: "The Bot Company",
    role: "Research & Development Specialist",
    period: "Sep 2026 — Present",
    note: "Building bots",
  },
  {
    company: "Hotbox",
    role: "Junior Software Engineer",
    period: "Jul 2026 — Oct 2026",
    note: "RAG pipelines and backend infrastructure",
  },
  {
    company: "Rayca Precision",
    role: "Software Engineer Intern",
    period: "Nov 2024 — Feb 2025",
    note: "Cut manual workflows by 35% · Improved system reliability by 30%",
  },
  {
    company: "TechPoint",
    role: "Xplore Program · Software Engineer",
    period: "Jun 2024 — Jul 2024",
    note: "Boosted engagement 40% · Cut release cycles by 25%",
  },
  {
    company: "Digital Consulting LLC",
    role: "Software Engineer Intern",
    period: "Nov 2021 — Jan 2022",
    note: "Improved throughput by 28% · Reduced system overhead by 22%",
  },
];

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="grid gap-4 py-10 sm:py-14 md:grid-cols-12 md:gap-8">
      <h3 className={`${label} md:col-span-3`}>{title}</h3>
      <div className="md:col-span-9">{children}</div>
    </Reveal>
  );
}

export default function About() {
  return (
    <section id="about" className="py-10 sm:py-16">
      <div className={container}>
        <Block title="About">
          <p className="max-w-4xl text-2xl font-medium leading-[1.2] tracking-[-0.025em] text-fg sm:text-[2.5rem]">
            I&apos;m a Computer Science &amp; Data Science graduate of DePauw University (May 2026).{" "}
            <span className="text-muted">
              I care deeply about writing software that solves real problems — the kind that ships fast, holds
              up in production, and scales.
            </span>
          </p>
        </Block>

        <Block title="Experience">
          <ul>
            {experiences.map((exp) => (
              <li
                key={exp.company}
                className="group grid gap-1 border-t border-line py-5 first:border-t-0 first:pt-0 sm:grid-cols-9 sm:gap-8"
              >
                <p className="text-lg font-semibold tracking-[-0.02em] text-fg transition-transform duration-300 ease-out group-hover:translate-x-2 sm:col-span-3 sm:text-xl">
                  {exp.company}
                </p>
                <div className="sm:col-span-4">
                  <p className="text-base text-fg">{exp.role}</p>
                  <p className="mt-0.5 text-sm text-muted">{exp.note}</p>
                </div>
                <p className="text-sm text-muted sm:col-span-2 sm:text-right">{exp.period}</p>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Tools">
          <p className="max-w-3xl text-lg leading-relaxed text-fg sm:text-xl">
            Python, TypeScript, LangChain, LangGraph, FAISS, FastAPI, React, React Native, PostgreSQL, AWS and
            Docker.
          </p>
        </Block>

        <Block title="Education">
          <p className="max-w-3xl text-lg leading-relaxed text-fg sm:text-xl">
            DePauw University, Computer Science &amp; Data Science, 2026.{" "}
            <span className="text-muted">
              Dean&apos;s List, 3× honoree. Salesforce Platform Developer I in progress.
            </span>
          </p>
        </Block>
      </div>
    </section>
  );
}
