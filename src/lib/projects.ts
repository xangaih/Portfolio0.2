/** The work shown on the page. The assistant reads the same list. */
export type Project = {
  /** Used for links to the project, on the page and in the assistant's answers. */
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  description: string;
  tech: string[];
  links: { label: string; href: string }[];
  video?: { src: string; poster: string };
};

export const projects: Project[] = [
  {
    id: "review-tool",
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
    id: "fingerspell",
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
    id: "concierge",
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
    id: "receipts",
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
    id: "possible-leads",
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
    id: "ace-ai",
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
    id: "toxic-comments",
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
    id: "gateway-to-gold",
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
