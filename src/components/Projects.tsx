"use client";

import { useState, type PointerEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { Reveal, container, label, textLink } from "@/components/ui";

type Project = {
  title: string;
  subtitle: string;
  tag: string;
  description: string;
  tech: string[];
  links: { label: string; href: string }[];
};

const projects: Project[] = [
  {
    title: "Fingerspell",
    subtitle: "On-Device ASL Fingerspelling to Text",
    tag: "Meta Hackathon · 2nd Place",
    description:
      "Sign a word letter by letter at a small camera and it appears as text, fully on-device on an Arm microcontroller with no phone or cloud. A 0.9 MB quantized MobileNetV2 reads 24 letters at about 2.3 ms per frame.",
    tech: ["Python", "PyTorch", "ExecuTorch", "MobileNetV2", "int8 Quantization", "Arm Cortex-M55", "Ethos-U85 NPU"],
    links: [{ label: "Devpost", href: "https://devpost.com/software/fingerspell-e9y3ag" }],
  },
  {
    title: "Concierge",
    subtitle: "Voice-First AI Travel Agent",
    tag: "Voice AI / Agents",
    description:
      "A multi-agent travel planner you talk to by phone or chat. It plans against a real budget, surfaces tradeoffs, and adapts its voice to how the caller speaks.",
    tech: ["Python", "Guava SDK", "FastAPI", "SQLite", "Multi-Agent", "Voice AI", "Multimodal"],
    links: [{ label: "GitHub", href: "https://github.com/xangaih/guava-agent.git" }],
  },
  {
    title: "Receipts",
    subtitle: "AI Vendor Claim Auditor",
    tag: "AI / Cost-Aware LLM Cascade",
    description:
      "Audits every vendor's marketing claims in an AI category against public evidence in about 90 seconds for about $2. A cost-aware cascade sends only the hard cases to Claude, cutting cost roughly 10x.",
    tech: ["Python", "FastAPI", "Claude Sonnet", "Qwen3 / vLLM", "Tavily", "SSE", "React", "Vite"],
    links: [
      { label: "GitHub", href: "https://github.com/xangaih/Reciepts.git" },
      { label: "Live demo", href: "https://receipts-frontend-production.up.railway.app/" },
    ],
  },
  {
    title: "Possible Leads",
    subtitle: "AI Lead Qualification Pipeline",
    tag: "AI / Lead Scoring",
    description:
      "Turns a raw dump of Instagram DMs and profiles into a scored, triaged lead queue with suggested replies. A batch of leads processes in about a minute.",
    tech: ["Python", "Claude Sonnet", "FastAPI", "React", "Tailwind CSS", "Concurrent Pipelines"],
    links: [{ label: "GitHub", href: "https://github.com/xangaih/Possible_leads.git" }],
  },
  {
    title: "ACE AI",
    subtitle: "Production AI Platform",
    tag: "AI / LLM",
    description:
      "A RAG assistant platform built on OpenAI, FAISS and LangChain, with a Streamlit interface and REST API endpoints.",
    tech: ["Python", "LangChain", "FAISS", "OpenAI API", "Streamlit", "REST APIs", "Linux"],
    links: [{ label: "GitHub", href: "https://github.com/xangaih/ACE_AI.git" }],
  },
  {
    title: "Toxic Comments Classifier",
    subtitle: "ML Moderation System",
    tag: "ML / NLP",
    description:
      "An end-to-end moderation pipeline hitting 90% precision and recall, with audit logging, a Gradio demo and a Dockerized CI/CD deployment.",
    tech: ["Python", "TensorFlow", "LLMs", "Gradio", "Docker", "CI/CD", "NumPy", "pandas"],
    links: [{ label: "GitHub", href: "https://github.com/xangaih/Toxic-Comment-Classification.git" }],
  },
  {
    title: "GatewayToGold",
    subtitle: "Cross-Platform Mobile App",
    tag: "Full-Stack / Cloud",
    description:
      "A cross-platform React Native app serving 100+ active users, with real-time data sync across MongoDB, Firebase and AWS.",
    tech: ["React Native", "TypeScript", "MongoDB", "AWS", "Firebase", "Azure", "CI/CD"],
    links: [{ label: "GitHub", href: "https://github.com/xangaih/GTG.git" }],
  },
];

const PREVIEW_WIDTH = 340;

export default function Projects() {
  const [open, setOpen] = useState<string | null>(null);
  const [hovered, setHovered] = useState<Project | null>(null);

  // Preview card that trails the cursor (mouse only)
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 260, damping: 28, mass: 0.5 });

  const track = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const flip = e.clientX + PREVIEW_WIDTH + 48 > window.innerWidth;
    x.set(flip ? e.clientX - PREVIEW_WIDTH - 24 : e.clientX + 24);
    y.set(e.clientY + 24);
  };

  const preview = hovered && hovered.title !== open ? hovered : null;

  return (
    <section id="work" className="py-20 sm:py-32">
      <div className={container}>
        <Reveal>
          <h2 className={`${label} mb-6 sm:mb-10`}>Work</h2>
        </Reveal>

        <Reveal>
          <ul className="group/list" onPointerMove={track} onPointerLeave={() => setHovered(null)}>
            {projects.map((project, i) => {
              const isOpen = open === project.title;
              return (
                <li
                  key={project.title}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(project)}
                  className={`transition-opacity duration-300 hover:!opacity-100 ${
                    isOpen ? "" : "group-hover/list:opacity-30"
                  }`}
                >
                  <button
                    onClick={() => setOpen(isOpen ? null : project.title)}
                    aria-expanded={isOpen}
                    aria-controls={`project-${i}`}
                    className="group flex w-full items-baseline justify-between gap-8 py-2 text-left sm:py-3"
                  >
                    <h3 className="text-[clamp(2rem,6vw,5.5rem)] font-semibold leading-[1.05] tracking-[-0.045em] text-fg transition-transform duration-500 ease-out group-hover:translate-x-3">
                      {project.title}
                    </h3>
                    <span className="hidden shrink-0 text-sm text-muted lg:block">{project.subtitle}</span>
                  </button>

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
                        <div className="max-w-2xl pb-10 pt-3">
                          <p className="mb-3 text-sm text-muted">
                            {project.subtitle} · {project.tag}
                          </p>
                          <p className="text-lg leading-relaxed text-fg">{project.description}</p>
                          <p className="mt-4 text-sm leading-relaxed text-muted">{project.tech.join(" · ")}</p>
                          <p className="mt-5 flex gap-6 text-sm font-medium text-fg">
                            {project.links.map((link) => (
                              <a
                                key={link.label}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${project.title} ${link.label}`}
                                className={textLink}
                              >
                                {link.label}
                              </a>
                            ))}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </div>

      <motion.div
        aria-hidden="true"
        style={{ x: sx, y: sy, width: PREVIEW_WIDTH }}
        className="pointer-events-none fixed left-0 top-0 z-30"
      >
        <AnimatePresence>
          {preview && (
            <motion.div
              key={preview.title}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.2 }}
              className="absolute left-0 top-0 w-full origin-top-left rounded-2xl bg-fg p-5 text-ink shadow-xl shadow-black/15"
            >
              <p className="mb-2 text-xs text-ink/60">{preview.tag}</p>
              <p className="text-sm leading-relaxed">{preview.description}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
