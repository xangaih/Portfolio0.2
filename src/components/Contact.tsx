"use client";

import { Mail, ArrowUpRight } from "lucide-react";
import { GithubIcon, LinkedinIcon } from "@/components/icons";
import { PillLink, Reveal, SectionHeader, container } from "@/components/ui";

const contacts = [
  {
    icon: Mail,
    label: "Email",
    value: "khangaienkhbat2026@depauw.edu",
    href: "mailto:khangaienkhbat2026@depauw.edu",
    description: "Best way to reach me",
  },
  {
    icon: LinkedinIcon,
    label: "LinkedIn",
    value: "linkedin.com/in/khangai-enkhbat-mongol01",
    href: "https://www.linkedin.com/in/khangai-enkhbat-mongol01/",
    description: "Let's connect professionally",
  },
  {
    icon: GithubIcon,
    label: "GitHub",
    value: "github.com/xangaih",
    href: "https://github.com/xangaih",
    description: "See my code in action",
  },
];

export default function Contact() {
  return (
    <section id="contact" className="py-16 sm:py-24">
      <div className={container}>
        <SectionHeader index="05" title="Contact" />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
          {/* Headline card */}
          <Reveal className="flex min-h-[420px] flex-col justify-between rounded-[28px] bg-fg p-7 text-ink sm:rounded-[36px] sm:p-10 lg:col-span-7 lg:p-12">
            <h3 className="text-5xl font-semibold leading-[0.95] tracking-[-0.045em] sm:text-7xl">
              Let&apos;s build something
              <br />
              great together.
            </h3>
            <div className="mt-12 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <p className="max-w-sm text-base font-medium leading-relaxed text-ink/70 sm:text-lg">
                I&apos;m always open to new opportunities and interesting conversations. If you&apos;re hiring,
                let&apos;s talk.
              </p>
              <PillLink href="mailto:khangaienkhbat2026@depauw.edu" variant="accent">
                <span className="flex items-center gap-2">
                  <Mail size={16} />
                  Send Me an Email
                </span>
              </PillLink>
            </div>
          </Reveal>

          {/* Contact links */}
          <Reveal delay={0.1} className="flex flex-col justify-center lg:col-span-5 lg:pl-8">
            {contacts.map((c) => {
              const Icon = c.icon;
              return (
                <a
                  key={c.label}
                  href={c.href}
                  target={c.href.startsWith("mailto") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  className="group flex items-center gap-5 border-t border-line-strong py-6 last:border-b"
                >
                  <Icon size={20} className="shrink-0 text-fg" />
                  <div className="min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-3">
                    <p className="break-all text-base font-semibold tracking-tight text-fg sm:text-lg">{c.value}</p>
                    <p className="mt-0.5 text-sm text-muted">{c.description}</p>
                  </div>
                  <ArrowUpRight
                    size={20}
                    className="shrink-0 text-dim transition-all duration-300 group-hover:rotate-45 group-hover:text-fg"
                  />
                </a>
              );
            })}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
