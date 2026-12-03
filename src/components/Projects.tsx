"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Hand, Plus, Zap, Shield, Globe, Phone, Receipt, Target } from "lucide-react";
import { GithubIcon } from "@/components/icons";
import { Reveal, SectionHeader, card, chip, container } from "@/components/ui";

const projects = [
  {
    icon: Hand,
    title: "Fingerspell",
    subtitle: "On-Device ASL Fingerspelling to Text",
    description:
      "Sign a word letter by letter in ASL at a small camera and it appears as text instantly — running entirely on an Alif Ensemble E8 microcontroller (Arm Cortex-M55 + Ethos-U85 NPU) with ExecuTorch, with no phone, cloud, or internet. Placed 2nd at the Arm + ExecuTorch Edge AI Challenge at SF State (October 2026). Each camera frame is cropped to a fixed hand box on the CPU, a 24-letter int8 MobileNetV2-0.5 runs on the NPU, and a CPU decoder turns stable letters into words: a letter commits only after holding confidence across consecutive frames, double letters need a release in between, and a pause inserts a space. The model is 0.9 MB, needs 321 KiB of SRAM, runs all 55 of its operators on the NPU at an estimated 2.3 ms per frame, and keeps 97.4% accuracy after int8 quantization on the held-out split. Built in one weekend by a team of three, where I worked on the Python tooling and the letter-to-word decoder.",
    tech: ["Python", "PyTorch", "ExecuTorch", "MobileNetV2", "int8 Quantization", "Arm Cortex-M55", "Ethos-U85 NPU", "C/C++"],
    github: "https://github.com/xangaih/Fingerspell",
    live: null,
    tag: "Edge AI · 2nd Place",
  },
  {
    icon: Phone,
    title: "Concierge",
    subtitle: "Voice-First AI Travel Agent",
    description:
      "A multimodal, multi-agent travel-planning system built on the Guava voice-agent framework. Callers reach the orchestrating agent, \"Connie,\" over phone, WebRTC, or live mic — or type in a text-chat mode — and plan a trip out loud or on-screen. Connie coordinates a multi-agent architecture of specialized modules for hotels, restaurants, experiences, and budget, proposing options against a real budget, tracking the itinerary in SQLite, and surfacing concrete tradeoffs (a cheaper swap, dropping an optional stop, raising the budget) whenever a request would blow it. Its standout feature is adaptive vocal register: rather than asking callers to pick a voice, Connie opens neutral and silently shifts persona to match how the caller talks — detected via a fast, deterministic lexical classifier rather than an LLM call — while still recognizing returning callers by phone number. Ships with an intent-recognition layer for itinerary actions and a judge-facing FastAPI dashboard that renders visual trip recaps.",
    tech: ["Python", "Guava SDK", "FastAPI", "SQLite", "Multi-Agent", "Voice AI", "Multimodal"],
    github: "https://github.com/xangaih/guava-agent.git",
    live: null,
    tag: "Voice AI / Agents",
  },
  {
    icon: Receipt,
    title: "Receipts",
    subtitle: "AI Vendor Claim Auditor",
    description:
      "Audits the marketing claims of every vendor in an AI product category against public evidence — in about 90 seconds, for about $2. The pipeline reads each vendor's homepage, decomposes the copy into atomic, testable outcome claims, hunts the public web (via Tavily) for evidence behind each one, and judges every claim as publicly substantiated, self-reported only, or no public receipt — then rolls the results into a live credibility leaderboard and a market-wide Claim Inflation Index. The core bet is economic: a cost-aware inference cascade routes each claim to the cheapest model that can handle it (a small open-weights model for the easy majority) and escalates to Claude only for the cases it isn't confident on, cutting cost roughly 10x and latency roughly 5x versus running a frontier model on everything. Every model and tool call — cheap-tier attempts, escalations, web searches, page scrapes — is wrapped in a telemetry probe streamed live to a React dashboard over Server-Sent Events, and substantiated claims get rendered into a shareable \"honest ad\" image via generative image overlay.",
    tech: ["Python", "FastAPI", "Claude Sonnet", "Qwen3 / vLLM", "Tavily", "SSE", "React", "Vite"],
    github: "https://github.com/xangaih/Reciepts.git",
    live: "https://receipts-frontend-production.up.railway.app/",
    tag: "AI / Cost-Aware LLM Cascade",
  },
  {
    icon: Target,
    title: "Possible Leads",
    subtitle: "AI Lead Qualification Pipeline",
    description:
      "A parallelized pipeline that turns a raw dump of Instagram DMs and profiles into a triaged, scored lead queue for a small business. Each lead runs through four Claude-powered stages — extracting concrete facts from the profile and message (niche fit, pain points expressed, price awareness, spam signals), scoring quality and buying intent against the business's own goals and ideal-customer profile, drafting on-brand suggested DM replies, and enriching the record with deterministic signals like engagement rate and follower tier — fanned out across a thread pool so a batch of leads processes in about a minute. Leads land in an important / needs-reply / all-others triage queue behind a FastAPI backend and a React + Tailwind review UI, so a business owner can skip the noise and reply to what's actually worth their time.",
    tech: ["Python", "Claude Sonnet", "FastAPI", "React", "Tailwind CSS", "Concurrent Pipelines"],
    github: "https://github.com/xangaih/Possible_leads.git",
    live: null,
    tag: "AI / Lead Scoring",
  },
  {
    icon: Zap,
    title: "ACE AI",
    subtitle: "Production AI Platform",
    description:
      "A full-scale AI assistant platform built for real-world deployment. Integrates OpenAI's API with a FAISS vector store for semantic search and retrieval-augmented generation (RAG), powered by LangChain orchestration. Features a fast Streamlit interface, security-aware data handling, and REST API endpoints — engineered from the ground up on Linux with production reliability in mind.",
    tech: ["Python", "LangChain", "FAISS", "OpenAI API", "Streamlit", "REST APIs", "Linux"],
    github: "https://github.com/xangaih/ACE_AI.git",
    live: null,
    tag: "AI / LLM",
  },
  {
    icon: Shield,
    title: "Toxic Comments Classifier",
    subtitle: "ML Moderation System",
    description:
      "End-to-end machine learning pipeline for detecting toxic content at scale. Leveraged TensorFlow and fine-tuned LLMs to hit 90% precision/recall. Architected with audit logging, compliance flags, and a Gradio-powered demo UI. Automated the full deployment lifecycle with Docker and CI/CD pipelines — production-ready, scalable, and built with enterprise moderation workflows in mind.",
    tech: ["Python", "TensorFlow", "LLMs", "Gradio", "Docker", "CI/CD", "NumPy", "pandas"],
    github: "https://github.com/xangaih/Toxic-Comment-Classification.git",
    live: null,
    tag: "ML / NLP",
  },
  {
    icon: Globe,
    title: "GatewayToGold",
    subtitle: "Cross-Platform Mobile App",
    description:
      "A cross-platform React Native app serving 100+ active users with real-time data sync and multi-cloud infrastructure. Built ingestion pipelines across MongoDB, Firebase, and AWS with Azure integration for analytics. Exposed a typed TypeScript API layer, accelerated iteration cycles with Cursor-assisted development, and maintained reliability through continuous CI/CD loops with real user feedback.",
    tech: ["React Native", "TypeScript", "MongoDB", "AWS", "Firebase", "Azure", "CI/CD"],
    github: "https://github.com/xangaih/GTG.git",
    live: null,
    tag: "Full-Stack / Cloud",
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

        <Reveal className={`${card} overflow-hidden`}>
          {projects.map((project, i) => {
            const isOpen = open === project.title;
            const Icon = project.icon;
            return (
              <article key={project.title} className="group border-b border-line last:border-b-0">
                <div className="flex items-center gap-3 pr-6 transition-colors duration-300 hover:bg-card-2 sm:pr-10">
                  <button
                    onClick={() => setOpen(isOpen ? null : project.title)}
                    aria-expanded={isOpen}
                    aria-controls={`project-${i}`}
                    className="flex min-w-0 flex-1 items-center gap-4 py-6 pl-6 text-left sm:gap-8 sm:py-8 sm:pl-10"
                  >
                    <span className="hidden w-8 font-mono text-xs text-dim sm:block">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-2">
                      <h3 className="text-xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
                        {project.title}
                      </h3>
                      <span className="mt-1 block text-sm text-muted sm:text-base">{project.subtitle}</span>
                    </span>
                    <span className="hidden items-center gap-2 whitespace-nowrap text-sm text-muted lg:flex">
                      <Icon size={15} className="text-accent" />
                      {project.tag}
                    </span>
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-fg transition-transform duration-300 ${
                        isOpen ? "rotate-45" : ""
                      }`}
                    >
                      <Plus size={16} />
                    </span>
                  </button>

                  <a
                    href={project.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${project.title} GitHub`}
                    className={iconLink}
                  >
                    <GithubIcon size={16} />
                  </a>
                  {project.live && (
                    <a
                      href={project.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${project.title} Live Demo`}
                      className={iconLink}
                    >
                      <ExternalLink size={16} />
                    </a>
                  )}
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
                      <div className="px-6 pb-8 pt-2 sm:px-10 sm:pb-10 sm:pl-[6.5rem]">
                        <p className="mb-4 flex items-center gap-2 text-sm text-muted lg:hidden">
                          <Icon size={15} className="text-accent" />
                          {project.tag}
                        </p>
                        <p className="max-w-3xl text-base leading-relaxed text-muted">{project.description}</p>
                        <div className="mt-6 flex flex-wrap gap-2">
                          {project.tech.map((t) => (
                            <span key={t} className={chip}>
                              {t}
                            </span>
                          ))}
                        </div>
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
