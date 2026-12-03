"use client";

import { Reveal, SectionHeader, container, display, label, textLink } from "@/components/ui";

const EMAIL = "khangaienkhbat912@gmail.com";

const links = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/khangai-enkhbat-mongol01/" },
  { label: "GitHub", href: "https://github.com/xangaih" },
];

export default function Contact() {
  return (
    <section id="contact" className={`${container} pb-24 pt-24 sm:pb-6 sm:pt-36`}>
      <SectionHeader index="05" title="Contact" />

      <Reveal>
        <p className="mb-10 max-w-md text-lg leading-snug text-fg sm:mb-16 sm:text-xl lg:ml-[25%]">
          I&apos;m always open to new opportunities and interesting conversations. If you&apos;re hiring,
          let&apos;s talk.
        </p>
        <a
          href={`mailto:${EMAIL}`}
          className={`${display} block whitespace-nowrap text-[4.9vw] text-fg transition-colors duration-300 hover:text-accent`}
        >
          {EMAIL}
        </a>
        <p className={`${label} mt-10 flex gap-6 text-fg sm:mt-16`}>
          {links.map((link) => (
            <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" className={textLink}>
              {link.label}
            </a>
          ))}
        </p>
      </Reveal>
    </section>
  );
}
