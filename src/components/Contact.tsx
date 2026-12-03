"use client";

import { Reveal, container, label, textLink } from "@/components/ui";

const EMAIL = "khangaienkhbat2026@depauw.edu";

const links = [
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/khangai-enkhbat-mongol01/",
  },
  { label: "GitHub", href: "https://github.com/xangaih" },
];

export default function Contact() {
  return (
    <section id="contact" className="pb-28 pt-20 sm:pb-16 sm:pt-32">
      <div className={container}>
        <Reveal>
          <h2 className={`${label} mb-6 sm:mb-10`}>Contact</h2>
          <a
            href={`mailto:${EMAIL}`}
            className="block break-all text-[clamp(1.25rem,5.3vw,5.25rem)] font-semibold leading-[1.05] tracking-[-0.045em] text-fg transition-colors duration-300 hover:text-accent"
          >
            {EMAIL}
          </a>
          <p className="mt-4 max-w-xl text-lg text-muted">
            I&apos;m always open to new opportunities and interesting
            conversations. If you&apos;re hiring, let&apos;s talk.
          </p>

          <div className="mt-20 flex flex-wrap items-center justify-between gap-4 text-sm text-muted sm:mt-32">
            <p className="flex gap-6 font-medium text-fg">
              {links.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={textLink}
                >
                  {link.label}
                </a>
              ))}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
