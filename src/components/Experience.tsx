"use client";

import { Calendar, MapPin } from "lucide-react";
import { Reveal, SectionHeader, card, chip, container } from "@/components/ui";

const experiences = [
  {
    company: "Hotbox",
    role: "Junior Software Engineer",
    period: "Jul 2026 — Present",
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
  return (
    <section id="experience" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="02" title="Experience" meta={`${experiences.length} roles`} />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
          {experiences.map((exp, i) => {
            const current = exp.period.includes("Present");
            return (
              <Reveal
                key={exp.company}
                delay={current ? 0 : 0.08 * i}
                className={`${card} group p-7 transition-colors duration-300 hover:border-accent/50 sm:p-9 ${
                  current ? "grid gap-8 lg:col-span-3 lg:grid-cols-12 lg:p-12" : "flex flex-col"
                }`}
              >
                <div className={current ? "flex flex-col lg:col-span-5" : "flex flex-col"}>
                  <div className="mb-8 flex items-center justify-between gap-4 text-xs text-dim">
                    <span className="font-mono">0{i + 1}</span>
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      {current ? (
                        <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                      ) : (
                        <Calendar size={12} />
                      )}
                      {exp.period}
                    </span>
                  </div>

                  <h3 className="text-2xl font-semibold leading-[1.1] tracking-[-0.035em] sm:text-3xl">
                    <span className="block text-fg">{exp.company}.</span>
                    <span className="block text-muted">{exp.role}</span>
                  </h3>

                  {exp.location && (
                    <p className="mt-4 flex items-center gap-1.5 text-sm text-dim">
                      <MapPin size={13} />
                      {exp.location}
                    </p>
                  )}
                </div>

                <div className={current ? "lg:col-span-7 lg:self-end" : "mt-8 flex flex-1 flex-col"}>
                  {exp.highlight && (
                    <ul className="mb-8 flex flex-col gap-2.5">
                      {exp.highlight.split(" · ").map((line) => (
                        <li key={line} className="flex items-start gap-2.5 text-base leading-snug text-fg/90">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className={`flex flex-wrap gap-2 ${current ? "" : "mt-auto"}`}>
                    {exp.tags.map((tag) => (
                      <span key={tag} className={chip}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
