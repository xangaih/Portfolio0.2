"use client";

import { Reveal, SectionHeader, container, display, label } from "@/components/ui";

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
    note: "Forward-deployed with customers · RAG pipelines and backend infrastructure",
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

export default function Experience() {
  return (
    <section id="experience" className={`${container} py-24 sm:py-36`}>
      <SectionHeader index="03" title="Experience" />

      <Reveal>
        <ul>
          {experiences.map((exp) => (
            <li key={exp.company} className="group border-t border-line py-5 last:border-b sm:py-6">
              <div className={`${label} mb-3 grid grid-cols-4 gap-x-4`}>
                <span className="col-span-2 text-fg sm:col-span-1">{exp.role}</span>
                <span className="col-span-4 row-start-2 mt-1 text-muted sm:col-span-2 sm:row-start-auto sm:mt-0">
                  {exp.note}
                </span>
                <span className="col-span-2 text-right text-muted sm:col-span-1">{exp.period}</span>
              </div>
              <p
                className={`${display} text-[clamp(1.75rem,5vw,4.5rem)] text-fg transition-transform duration-500 ease-out group-hover:translate-x-3`}
              >
                {exp.company}
              </p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
