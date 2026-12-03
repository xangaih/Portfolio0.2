"use client";

import { Reveal, SectionHeader, card, chip, container } from "@/components/ui";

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

const allSkills = skillCategories.flatMap((cat) => cat.skills);

export default function Skills() {
  return (
    <section id="skills" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="04" title="Skills" meta={`${allSkills.length} tools`} />

        {/* Marquee of everything; the full list is in the cards below */}
        <Reveal className={`${card} mb-3 overflow-hidden py-6 sm:mb-4 sm:py-8`}>
          <div className="marquee-mask overflow-hidden" aria-hidden="true">
            <div className="flex w-max animate-marquee">
              {[...allSkills, ...allSkills].map((skill, i) => (
                <span key={i} className={`${chip} mr-2 !px-5 !py-2.5 !text-base`}>
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </Reveal>

        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {skillCategories.map((cat, i) => (
            <Reveal
              key={cat.label}
              delay={0.06 * (i % 3)}
              className={`${card} p-7 transition-colors duration-300 hover:border-accent/50 sm:p-9`}
            >
              <div className="mb-8 flex items-center justify-between">
                <span className="font-mono text-xs text-dim">0{i + 1}</span>
                <span className="font-mono text-xs text-dim">{cat.skills.length}</span>
              </div>
              <h3 className="mb-6 text-2xl font-semibold tracking-[-0.035em] text-fg">{cat.label}.</h3>
              <div className="flex flex-wrap gap-2">
                {cat.skills.map((skill) => (
                  <span
                    key={skill}
                    className={`${chip} cursor-default transition-colors duration-200 hover:border-accent hover:text-accent`}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
