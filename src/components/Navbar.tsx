"use client";

import { container } from "@/components/ui";

const navLinks = [
  { label: "Work", href: "#work" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  return (
    <header className="absolute inset-x-0 top-0 z-40 pt-6 sm:pt-8">
      <nav className={`${container} flex justify-end gap-6 text-sm font-medium text-fg sm:gap-10`}>
        {navLinks.map((link) => (
          <a key={link.label} href={link.href} className="transition-colors duration-200 hover:text-accent">
            {link.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
