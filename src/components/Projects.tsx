"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Plus } from "lucide-react";
import { GithubIcon } from "@/components/icons";
import {
  Reveal,
  SectionHeader,
  container,
  row,
  toggleIcon,
} from "@/components/ui";

type Project = {
  title: string;
  subtitle: string;
  tag: string;
  description: string;
  tech: string[];
  github?: string;
  link?: { label: string; href: string };
};

const projects: Project[] = [
  {
    title: "Fingerspell",
    subtitle: "On-Device ASL Fingerspelling to Text",
    tag: "Meta Hackathon · 2nd Place",
    description:
      "Sign a word letter by letter at a small camera and it appears as text, fully on-device on an Arm microcontroller with no phone or cloud. A 0.9 MB quantized MobileNetV2 reads 24 letters at about 2.3 ms per frame.",
    tech: [
      "Python",
      "PyTorch",
      "ExecuTorch",
      "MobileNetV2",
      "int8 Quantization",
      "Arm Cortex-M55",
      "Ethos-U85 NPU",
    ],
    link: {
      label: "Devpost",
      href: "https://devpost.com/software/fingerspell-e9y3ag",
    },
  },
  {
    title: "Concierge",
    subtitle: "Voice-First AI Travel Agent",
    tag: "Voice AI / Agents",
    description:
      "A multi-agent travel planner you talk to by phone or chat. It plans against a real budget, surfaces tradeoffs, and adapts its voice to how the caller speaks.",
    tech: [
      "Python",
      "Guava SDK",
      "FastAPI",
      "SQLite",
      "Multi-Agent",
      "Voice AI",
      "Multimodal",
    ],
    github: "https://github.com/xangaih/guava-agent.git",
  },
  {
    title: "Receipts",
    subtitle: "AI Vendor Claim Auditor",
    tag: "AI / Cost-Aware LLM Cascade",
    description:
      "Audits every vendor's marketing claims in an AI category against public evidence in about 90 seconds for about $2. A cost-aware cascade sends only the hard cases to Claude, cutting cost roughly 10x.",
    tech: [
      "Python",
      "FastAPI",
      "Claude Sonnet",
      "Qwen3 / vLLM",
      "Tavily",
      "SSE",
      "React",
      "Vite",
    ],
    github: "https://github.com/xangaih/Reciepts.git",
    link: {
      label: "Live Demo",
      href: "https://receipts-frontend-production.up.railway.app/",
    },
  },
  {
    title: "Possible Leads",
    subtitle: "AI Lead Qualification Pipeline",
    tag: "AI / Lead Scoring",
    description:
      "Turns a raw dump of Instagram DMs and profiles into a scored, triaged lead queue with suggested replies. A batch of leads processes in about a minute.",
    tech: [
      "Python",
      "Claude Sonnet",
      "FastAPI",
      "React",
      "Tailwind CSS",
      "Concurrent Pipelines",
    ],
    github: "https://github.com/xangaih/Possible_leads.git",
  },
  {
    title: "ACE AI",
    subtitle: "Production AI Platform",
    tag: "AI / LLM",
    description:
      "A RAG assistant platform built on OpenAI, FAISS and LangChain, with a Streamlit interface and REST API endpoints.",
    tech: [
      "Python",
      "LangChain",
      "FAISS",
      "OpenAI API",
      "Streamlit",
      "REST APIs",
      "Linux",
    ],
    github: "https://github.com/xangaih/ACE_AI.git",
  },
  {
    title: "Toxic Comments Classifier",
    subtitle: "ML Moderation System",
    tag: "ML / NLP",
    description:
      "An end-to-end moderation pipeline hitting 90% precision and recall, with audit logging, a Gradio demo and a Dockerized CI/CD deployment.",
    tech: [
      "Python",
      "TensorFlow",
      "LLMs",
      "Gradio",
      "Docker",
      "CI/CD",
      "NumPy",
      "pandas",
    ],
    github: "https://github.com/xangaih/Toxic-Comment-Classification.git",
  },
  {
    title: "GatewayToGold",
    subtitle: "Cross-Platform Mobile App",
    tag: "Full-Stack / Cloud",
    description:
      "A cross-platform React Native app serving 100+ active users, with real-time data sync across MongoDB, Firebase and AWS.",
    tech: [
      "React Native",
      "TypeScript",
      "MongoDB",
      "AWS",
      "Firebase",
      "Azure",
      "CI/CD",
    ],
    github: "https://github.com/xangaih/GTG.git",
  },
];

const iconLink =
  "grid size-9 place-items-center rounded-full border border-line-strong text-fg transition-colors duration-200 hover:border-fg hover:bg-fg hover:text-ink";

export default function Projects() {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section id="projects" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="03" title="Projects" />

        <Reveal>
          {projects.map((project, i) => {
            const isOpen = open === project.title;
            return (
              <article key={project.title} className={row}>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setOpen(isOpen ? null : project.title)}
                    aria-expanded={isOpen}
                    aria-controls={`project-${i}`}
                    className="flex min-w-0 flex-1 items-center gap-4 py-6 text-left sm:gap-8 sm:py-7"
                  >
                    <span className="min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-3 md:grid md:grid-cols-2 md:items-baseline md:gap-8">
                      <h3 className="text-xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
                        {project.title}
                      </h3>
                      <span className="mt-1 block text-sm text-muted sm:text-base md:mt-0">
                        {project.subtitle}
                      </span>
                    </span>
                    <span className="hidden w-60 whitespace-nowrap text-right text-sm text-muted lg:block">
                      {project.tag}
                    </span>
                    <span
                      className={`${toggleIcon} ${isOpen ? "rotate-45" : ""}`}
                    >
                      <Plus size={16} />
                    </span>
                  </button>

                  <div className="flex gap-3 sm:w-[5.25rem]">
                    {project.github && (
                      <a
                        href={project.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${project.title} GitHub`}
                        className={iconLink}
                      >
                        <GithubIcon size={16} />
                      </a>
                    )}
                    {project.link && (
                      <a
                        href={project.link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${project.title} ${project.link.label}`}
                        className={iconLink}
                      >
                        <ExternalLink size={16} />
                      </a>
                    )}
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`project-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="max-w-3xl pb-8">
                        <p className="mb-3 text-sm text-dim lg:hidden">
                          {project.tag}
                        </p>
                        <p className="text-lg leading-relaxed text-fg">
                          {project.description}
                        </p>
                        <p className="mt-4 text-sm leading-relaxed text-muted">
                          {project.tech.join(" · ")}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
