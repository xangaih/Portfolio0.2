"use client";

import { container } from "@/components/ui";

export default function Footer() {
  return (
    <footer className="pb-28 pt-4 sm:pb-10">
      <div
        className={`${container} flex flex-col items-center justify-between gap-3 text-sm text-dim sm:flex-row`}
      >
        <p>
          Built by <span className="font-medium text-fg/90">Khangai Enkhbat</span>
          {" "}with Next.js &amp; Tailwind CSS
        </p>
        <p>
          <a
            href="https://github.com/xangaih"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-accent"
          >
            github.com/xangaih
          </a>
        </p>
      </div>
    </footer>
  );
}
