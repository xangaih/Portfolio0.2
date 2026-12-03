"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Menu, X } from "lucide-react";

const navLinks = [
  { label: "About", href: "#about" },
  { label: "Experience", href: "#experience" },
  { label: "Projects", href: "#projects" },
  { label: "Skills", href: "#skills" },
  { label: "Contact", href: "#contact" },
];

const pill = "rounded-full border border-line bg-card/80 backdrop-blur-xl";

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 lg:px-10"
    >
      <nav className="mx-auto flex max-w-[1400px] items-center justify-between gap-3">
        <a href="#hero" className={`${pill} flex items-center gap-2.5 p-1.5 min-[420px]:pr-4`}>
          <span className="grid size-9 place-items-center rounded-full bg-accent text-sm font-bold tracking-tight text-accent-ink">
            KE
          </span>
          <span className="hidden text-sm font-semibold tracking-tight text-fg min-[420px]:inline">Khangai Enkhbat</span>
        </a>

        <div className={`${pill} flex items-center gap-1 p-1.5`}>
          <ul className="hidden items-center md:flex">
            {navLinks.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  className="block rounded-full px-3.5 py-2 text-sm font-medium text-muted transition-colors duration-200 hover:bg-card-2 hover:text-fg"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <a
            href="mailto:khangaienkhbat2026@depauw.edu"
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink transition hover:brightness-110"
          >
            <Mail size={15} />
            Hire Me
          </a>

          <button
            className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium text-fg transition-colors hover:bg-card-2 md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            Menu
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="mx-auto mt-2 flex max-w-[1400px] flex-col rounded-[28px] border border-line bg-card/95 p-3 backdrop-blur-xl md:hidden"
          >
            {navLinks.map((link, i) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-baseline justify-between rounded-2xl px-4 py-3.5 text-2xl font-semibold tracking-tight text-fg transition-colors hover:bg-card-2"
              >
                {link.label}
                <span className="font-mono text-xs font-normal text-dim">0{i + 1}</span>
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
