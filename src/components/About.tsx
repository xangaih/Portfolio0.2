"use client";

import { GraduationCap, MapPin, Award } from "lucide-react";
import { Reveal, SectionHeader, card, container } from "@/components/ui";

const stats = [
  { value: "3+", label: "Years Building" },
  { value: "3", label: "Internships" },
  { value: "35%", label: "Workflow Reduction" },
  { value: "Dean's List", label: "3× Honoree" },
];

const facts = [
  { icon: GraduationCap, text: "DePauw University · CS / Data Science" },
  { icon: MapPin, text: "Greencastle, IN" },
  { icon: Award, text: "Salesforce Dev I (In Progress)" },
];

export default function About() {
  return (
    <section id="about" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="01" title="About Me" />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
          <Reveal className={`${card} flex flex-col p-7 sm:p-10 lg:col-span-7 lg:p-12`}>
            <p className="text-2xl font-medium leading-[1.2] tracking-[-0.03em] text-fg sm:text-[2rem]">
              I&apos;m a Computer Science &amp; Data Science graduate of{" "}
              <span className="text-accent">DePauw University</span> (May 2026).{" "}
              <span className="text-muted">
                I care deeply about writing software that solves real problems — the kind that ships fast,
                holds up in production, and scales.
              </span>
            </p>

            <div className="mt-10 grid gap-6 text-base leading-relaxed text-muted sm:grid-cols-2 sm:gap-8">
              <p>
                Across internships at Rayca Precision and TechPoint, I&apos;ve cut manual workflows by 35%,
                improved system reliability by 30%, and shipped high-impact features end-to-end. I thrive in
                fast-moving environments where ownership and craft matter equally.
              </p>
              <p>
                Currently a Junior Software Engineer at Hotbox, building RAG pipelines and backend
                infrastructure, and pursuing my Salesforce Platform Developer I certification alongside it.
              </p>
            </div>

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
                className={`${card} flex min-h-40 flex-col justify-between p-6 transition-colors duration-300 hover:border-accent/50 sm:min-h-52 sm:p-8`}
              >
                <p className="font-mono text-xs text-dim">0{i + 1}</p>
                <div>
                  <p className="mb-2 text-3xl font-semibold leading-none tracking-[-0.05em] text-fg sm:text-5xl">
                    {value}
                  </p>
                  <p className="text-sm text-muted">{label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
