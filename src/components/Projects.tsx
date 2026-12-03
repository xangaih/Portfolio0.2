"use client";

import { useState } from "react";
import { ExternalLink, Minus, Plus, Zap, Shield, Globe, Phone, Receipt, Target } from "lucide-react";
import { GithubIcon } from "@/components/icons";
import { Reveal, SectionHeader, card, chip, container } from "@/components/ui";

const projects = [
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

type Project = (typeof projects)[number];

const linkButton =
  "inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold text-fg transition-colors duration-200 hover:border-accent hover:text-accent";

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = project.icon;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <Reveal
      delay={0.08 * (index % 2)}
      className={`${card} group flex flex-col p-7 transition-colors duration-300 hover:border-accent/50 sm:p-10`}
    >
      <article className="flex flex-1 flex-col">
        <div className="mb-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl border border-line bg-card-2 text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-accent-ink">
              <Icon size={19} />
            </div>
            <span className="text-xs font-medium uppercase tracking-[0.14em] text-muted">{project.tag}</span>
          </div>
          <span className="font-mono text-xs text-dim">
            {pad(index + 1)} / {pad(projects.length)}
          </span>
        </div>

        <h3 className="mb-5 text-3xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-4xl">
          <span className="block text-fg">{project.title}.</span>
          <span className="block text-muted">{project.subtitle}</span>
        </h3>

        <p
          id={`project-${index}-description`}
          className={`text-base leading-relaxed text-muted ${expanded ? "" : "line-clamp-4"}`}
        >
          {project.description}
        </p>
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={`project-${index}-description`}
          className="mt-3 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-fg transition-colors hover:text-accent"
        >
          {expanded ? <Minus size={14} /> : <Plus size={14} />}
          {expanded ? "Show less" : "Read more"}
        </button>

        <div className="mt-8 flex flex-wrap gap-2">
          {project.tech.map((t) => (
            <span key={t} className={chip}>
              {t}
            </span>
          ))}
        </div>

        <div className="mt-auto flex flex-wrap gap-2 pt-8">
          <a
            href={project.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${project.title} GitHub`}
            className={linkButton}
          >
            <GithubIcon size={16} />
            GitHub
          </a>
          {project.live && (
            <a
              href={project.live}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.title} Live Demo`}
              className={linkButton}
            >
              <ExternalLink size={16} />
              Live Demo
            </a>
          )}
        </div>
      </article>
    </Reveal>
  );
}

export default function Projects() {
  return (
    <section id="projects" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="03" title="Projects" meta={`${projects.length} projects`} />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
          {projects.map((project, i) => (
            <ProjectCard key={project.title} project={project} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
