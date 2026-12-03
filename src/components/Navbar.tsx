"use client";

import { container, label, textLink } from "@/components/ui";

const navLinks = [
  { label: "About", href: "#about" },
  { label: "Experience", href: "#experience" },
  { label: "Work", href: "#work" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  return (
    <header className={`${container} ${label} absolute inset-x-0 top-0 z-40 grid grid-cols-4 gap-x-4 pt-4 text-fg`}>
      <p className="col-span-2 sm:col-span-1">
        Software Engineer
        <br />
        AI Systems
      </p>
      <p className="hidden sm:block">
        R&amp;D at The Bot Company
        <br />
        San Francisco, CA
      </p>
      <nav className="col-span-2 flex flex-col items-end gap-0.5 sm:flex-row sm:justify-end sm:gap-6">
        {navLinks.map((link) => (
          <a key={link.label} href={link.href} className={textLink}>
            {link.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
