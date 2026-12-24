"use client";

import { useState, type PointerEvent } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import {
  Reveal,
  SectionHeader,
  container,
  label,
  textLink,
} from "@/components/ui";

type Project = {
  title: string;
  subtitle: string;
  tag: string;
  description: string;
  tech: string[];
  links: { label: string; href: string }[];
  video?: { src: string; poster: string };
};

const projects: Project[] = [
  {
    title: "Collection Review Tool",
    subtitle: "Reviewer Tooling for Robot Data",
    tag: "Internal Tool · Private Repo",
    description:
      "The tool reviewers use to score robot recordings and send feedback to the people collecting them. Describe what went wrong and it finds the right feedback card and the guideline behind it, by meaning rather than keywords, and an assistant answers what-if questions from the guidelines. Reviewers edit their own version of the cards, and changes reach everyone through proposals that need approval.",
    tech: [
      "RAG",
      "LangChain",
      "LangGraph",
      "Semantic Search",
      "Embeddings",
      "pgvector",
      "Structured Outputs",
      "Prompt Caching",
      "Streaming",
      "LLM Evaluation",
      "Python",
      "FastAPI",
      "TypeScript",
      "React",
      "Supabase",
      "Vercel",
    ],
    links: [],
    video: { src: "/work/review-tool.mp4", poster: "/work/review-tool.jpg" },
  },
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
    links: [
      {
        label: "Devpost",
        href: "https://devpost.com/software/fingerspell-e9y3ag",
      },
    ],
    video: { src: "/work/fingerspell.mp4", poster: "/work/fingerspell.jpg" },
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
    links: [
      { label: "GitHub", href: "https://github.com/xangaih/guava-agent.git" },
    ],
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
    video: { src: "/work/receipts.mp4", poster: "/work/receipts.jpg" },
    links: [
      { label: "GitHub", href: "https://github.com/xangaih/Reciepts.git" },
      {
        label: "Live demo",
        href: "https://receipts-frontend-production.up.railway.app/",
      },
    ],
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
    links: [
      {
        label: "GitHub",
        href: "https://github.com/xangaih/Possible_leads.git",
      },
    ],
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
    links: [{ label: "GitHub", href: "https://github.com/xangaih/ACE_AI.git" }],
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
    links: [
      {
        label: "GitHub",
        href: "https://github.com/xangaih/Toxic-Comment-Classification.git",
      },
    ],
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
    links: [{ label: "GitHub", href: "https://github.com/xangaih/GTG.git" }],
  },
];

const PREVIEW_WIDTH = 340;
const PREVIEW_HEIGHT = 200; // of the tallest card, roughly
// Top padding that puts an 11px label on the first baseline of the row title
const nudge = "pt-[calc(var(--title)*0.86-10.5px)]";

export default function Projects() {
  const [open, setOpen] = useState<string | null>(null);
  const [hovered, setHovered] = useState<Project | null>(null);

  // Preview card that trails the cursor (mouse only)
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 260, damping: 28, mass: 0.5 });

  // The card swings in the direction it is pulled
  const speed = useSpring(useVelocity(sx), { stiffness: 180, damping: 22 });
  const rotateY = useTransform(speed, [-1600, 1600], [-28, 28]);
  const rotate = useTransform(speed, [-1600, 1600], [-5, 5]);

  const track = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const flip = e.clientX + PREVIEW_WIDTH + 48 > window.innerWidth;
    x.set(flip ? e.clientX - PREVIEW_WIDTH - 24 : e.clientX + 24);
    const low = e.clientY + PREVIEW_HEIGHT + 32 > window.innerHeight;
    y.set(low ? e.clientY - PREVIEW_HEIGHT - 24 : e.clientY + 24);
  };

  const preview = hovered && hovered.title !== open ? hovered : null;

  return (
    <section id="work" className={`${container} py-24 sm:py-36`}>
      <SectionHeader index="04" title="Work" />

      <Reveal>
        <ul
          className="group/list"
          onPointerMove={track}
          onPointerLeave={() => setHovered(null)}
        >
          {projects.map((project, i) => {
            const isOpen = open === project.title;
            return (
              <li
                key={project.title}
                onPointerEnter={(e) =>
                  e.pointerType === "mouse" && setHovered(project)
                }
                className={`border-t border-line transition-opacity duration-300 last:border-b hover:!opacity-100 ${
                  isOpen ? "" : "group-hover/list:opacity-30"
                }`}
              >
                <button
                  onClick={() => setOpen(isOpen ? null : project.title)}
                  aria-expanded={isOpen}
                  aria-controls={`project-${i}`}
                  className="group block w-full py-5 text-left sm:py-7"
                >
                  {/* Labels are nudged down to sit on the title's first baseline. This avoids grid
                      baseline alignment, which browsers resolve differently for wrapped titles. */}
                  <span className="grid grid-cols-12 items-start gap-x-4 [--title:clamp(1.5rem,2.9vw,2.75rem)]">
                    <span
                      className={`${label} col-span-2 ${nudge} text-muted sm:col-span-1`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="col-span-8 sm:col-span-5">
                      <h3 className="text-[length:var(--title)] font-semibold leading-[1.05] tracking-[-0.03em] text-fg transition-transform duration-500 ease-out group-hover:translate-x-3">
                        {project.title}
                      </h3>
                      <span
                        className={`${label} mt-2 block text-muted sm:hidden`}
                      >
                        {project.subtitle}
                      </span>
                    </span>
                    <span
                      className={`${label} ${nudge} hidden text-fg sm:col-span-3 sm:block`}
                    >
                      {project.subtitle}
                    </span>
                    <span
                      className={`${label} ${nudge} hidden text-muted sm:col-span-2 sm:block`}
                    >
                      {project.tag}
                    </span>
                    <span
                      className={`${label} col-span-2 ${nudge} text-right text-muted sm:col-span-1`}
                    >
                      {isOpen ? "Close" : "Open"}
                    </span>
                  </span>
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
                      <div className="max-w-2xl pb-10 sm:ml-[8.6%]">
                        {project.video && (
                          <video
                            src={project.video.src}
                            poster={project.video.poster}
                            controls
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            aria-label={`${project.title} demo film`}
                            // Not quite opaque: Chrome can otherwise black out the page around a film over the canvas
                            className="mb-6 aspect-video w-full border border-line bg-card opacity-[0.999]"
                          />
                        )}
                        <p className={`${label} mb-3 text-muted sm:hidden`}>
                          {project.tag}
                        </p>
                        <p className="text-lg leading-snug text-fg sm:text-xl">
                          {project.description}
                        </p>
                        <p className={`${label} mt-5 text-muted`}>
                          {project.tech.join(" · ")}
                        </p>
                        {project.links.length > 0 && (
                          <p className={`${label} mt-5 flex gap-6 text-fg`}>
                            {project.links.map((link) => (
                              <a
                                key={link.label}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${project.title} ${link.label}`}
                                className={`${textLink} underline underline-offset-4`}
                              >
                                {link.label}
                              </a>
                            ))}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </Reveal>

      <motion.div
        aria-hidden="true"
        style={{
          x: sx,
          y: sy,
          rotateY,
          rotate,
          width: PREVIEW_WIDTH,
          transformPerspective: 900,
        }}
        className="pointer-events-none fixed left-0 top-0 z-30"
      >
        <AnimatePresence>
          {preview && (
            <motion.div
              key={preview.title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`absolute left-0 top-0 w-full bg-fg/95 text-ink ${preview.video ? "p-1.5" : "p-5"}`}
            >
              {preview.video ? (
                <video
                  src={preview.video.src}
                  poster={preview.video.poster}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="aspect-video w-full opacity-95"
                />
              ) : (
                <>
                  <p className={`${label} mb-2 text-ink/60`}>{preview.tag}</p>
                  <p className="text-sm leading-snug">{preview.description}</p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
