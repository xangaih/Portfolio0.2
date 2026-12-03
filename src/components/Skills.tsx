"use client";

import { Reveal, SectionHeader, card, container } from "@/components/ui";

const skillCategories = [
  {
    label: "Languages",
    skills: ["Python", "JavaScript", "TypeScript", "C++", "Java", "SQL", "Bash/Shell"],
  },
  {
    label: "AI / ML",
    skills: ["TensorFlow", "LangChain", "OpenAI API", "FAISS", "NumPy", "pandas", "Gradio", "Streamlit"],
  },
  {
    label: "Frontend & Mobile",
    skills: ["React", "React Native", "Next.js", "Tailwind CSS", "HTML/CSS"],
  },
  {
    label: "Backend & Cloud",
    skills: ["REST APIs", "PostgreSQL", "MongoDB", "AWS (EC2, S3)", "Firebase", "Azure", "Docker"],
  },
  {
    label: "DevOps & Tools",
    skills: ["CI/CD", "Git", "pytest", "JUnit", "Unix/Linux", "Agile", "Performance Tuning"],
  },
  {
    label: "Concepts",
    skills: ["Data Structures", "OOP", "Machine Learning", "Security Tooling", "Networking", "Model Analysis"],
  },
];

export default function Skills() {
  return (
    <section id="skills" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="04" title="Skills" />

        <Reveal className={`${card} overflow-hidden`}>
          <dl>
            {skillCategories.map((cat) => (
              <div
                key={cat.label}
                className="grid gap-3 border-b border-line px-6 py-6 last:border-b-0 sm:px-10 sm:py-7 md:grid-cols-12 md:gap-8"
              >
                <dt className="text-sm text-muted md:col-span-3 md:pt-1">{cat.label}</dt>
                <dd className="flex flex-wrap gap-x-6 gap-y-2 md:col-span-9">
                  {cat.skills.map((skill) => (
                    <span
                      key={skill}
                      data-cursor
                      className="cursor-default text-lg font-medium tracking-[-0.02em] text-fg transition-colors duration-200 hover:text-accent sm:text-xl"
                    >
                      {skill}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}
