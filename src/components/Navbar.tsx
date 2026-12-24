"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { container, label, textLink } from "@/components/ui";

const navLinks = [
  { label: "About", href: "#about" },
  { label: "Experience", href: "#experience" },
  { label: "Work", href: "#work" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  return (
    <>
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
      <ReturnBar />
    </>
  );
}

/** Slim menu that slides in when the visitor scrolls back up, past the hero. */
function ReturnBar() {
  const { scrollY } = useScroll();
  const [shown, setShown] = useState(false);
  const [current, setCurrent] = useState("");

  useMotionValueEvent(scrollY, "change", (y) => {
    const delta = y - (scrollY.getPrevious() ?? 0);
    if (y < window.innerHeight * 0.9) setShown(false);
    else if (Math.abs(delta) > 2) setShown(delta < 0);
  });

  // The section crossing the upper part of the screen is the current one
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setCurrent(`#${entry.target.id}`)),
      { rootMargin: "-30% 0px -65% 0px" },
    );
    navLinks.forEach(({ href }) => {
      const section = document.querySelector(href);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <motion.nav
      aria-label="Sections"
      inert={!shown}
      initial={false}
      animate={{ y: shown ? "0%" : "-110%" }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`${container} ${label} fixed inset-x-0 top-0 z-40 flex justify-between border-b border-line bg-ink/[0.97] py-4 sm:justify-end sm:gap-6`}
    >
      <a href="#hero" className={`${textLink} text-muted sm:mr-auto`}>
        Top
      </a>
      {navLinks.map((link) => (
        <a
          key={link.label}
          href={link.href}
          aria-current={current === link.href ? "true" : undefined}
          className={`${textLink} ${current === link.href ? "text-fg" : "text-muted"}`}
        >
          {link.label}
        </a>
      ))}
    </motion.nav>
  );
}
