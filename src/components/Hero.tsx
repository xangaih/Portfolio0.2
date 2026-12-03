"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Mail, MapPin } from "lucide-react";
import { GithubIcon, LinkedinIcon } from "@/components/icons";
import { PillLink, container } from "@/components/ui";

const ease = [0.22, 1, 0.36, 1] as const;

const socials = [
  { icon: GithubIcon, href: "https://github.com/xangaih", label: "GitHub" },
  { icon: LinkedinIcon, href: "https://www.linkedin.com/in/khangai-enkhbat-mongol01/", label: "LinkedIn" },
  { icon: Mail, href: "mailto:khangaienkhbat2026@depauw.edu", label: "Email" },
];

/** Local time in Greencastle, IN. Rendered only on the client to avoid a hydration mismatch. */
function LocalTime() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const format = () =>
      new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "America/Indiana/Indianapolis",
      }).format(new Date());
    const tick = () => setTime(format());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);

  return <span className="font-mono tabular-nums">{time ?? "--:--"} local</span>;
}

function RisingWord({ word, delay, className = "" }: { word: string; delay: number; className?: string }) {
  return (
    <span className={`-mb-[0.2em] inline-block overflow-hidden pb-[0.2em] align-bottom ${className}`}>
      {word.split("").map((letter, i) => (
        <motion.span
          key={i}
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          transition={{ duration: 0.9, delay: delay + i * 0.035, ease }}
          className="inline-block"
        >
          {letter}
        </motion.span>
      ))}
    </span>
  );
}

export default function Hero() {
  return (
    <section id="hero" className="relative flex min-h-svh flex-col overflow-hidden pb-24 pt-28">
      {/* Soft accent glow */}
      <div className="pointer-events-none absolute -right-40 -top-40 size-[640px] rounded-full bg-accent/10 blur-[160px]" />

      <div className={`${container} relative flex flex-1 flex-col`}>
        {/* Meta row */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease }}
          className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted"
        >
          <span className="inline-flex items-center gap-2.5 rounded-full border border-line bg-card px-4 py-2 font-medium text-fg">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            Junior Software Engineer at Hotbox
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} />
            Greencastle, IN
          </span>
          <LocalTime />
          <div className="flex items-center gap-2 sm:ml-auto">
            {socials.map(({ icon: Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid size-10 place-items-center rounded-full border border-line text-muted transition-colors duration-200 hover:border-accent hover:text-accent"
              >
                <Icon size={17} />
              </a>
            ))}
          </div>
        </motion.div>

        <div className="flex-1" />

        {/* Name */}
        <h1
          aria-label="Khangai Enkhbat"
          className="mt-16 text-[clamp(3.6rem,15.5vw,15rem)] font-semibold leading-[0.92] tracking-[-0.065em] text-fg"
        >
          <span aria-hidden="true">
            <RisingWord word="Khangai" delay={0.25} />
            <br />
            <RisingWord word="Enkhbat" delay={0.4} className="text-muted" />
            <motion.span
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 1.05, ease }}
              className="ml-[0.06em] inline-block size-[0.14em] rounded-full bg-accent"
            />
          </span>
        </h1>

        {/* Role, tagline, actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.75, ease }}
          className="mt-8 grid gap-8 border-t border-line pt-6 sm:mt-10 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-7">
            <p className="mb-3 text-xl font-semibold tracking-tight text-fg sm:text-2xl">
              Software Engineer &nbsp;·&nbsp; AI &amp; Full-Stack
            </p>
            <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              CS &amp; Data Science graduate of DePauw University (May 2026). I ship production software — AI
              platforms, full-stack applications, and scalable systems — fast and with purpose.
            </p>
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5 lg:items-end">
            <div className="flex flex-wrap items-center gap-3">
              <PillLink href="#projects" variant="accent">
                View Projects
              </PillLink>
              <PillLink href="#contact">Get In Touch</PillLink>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
