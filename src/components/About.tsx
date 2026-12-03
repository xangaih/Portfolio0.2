"use client";

import type { ReactNode } from "react";
import { Reveal, SectionHeader, container, label } from "@/components/ui";

function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-4 gap-x-4 border-t border-line py-5">
      <h3 className={`${label} text-muted`}>{title}</h3>
      <p className="col-span-3 max-w-xl text-base leading-snug text-fg sm:text-lg">{children}</p>
    </div>
  );
}

export default function About() {
  return (
    <section id="about" className={`${container} py-24 sm:py-36`}>
      <SectionHeader index="02" title="About" />

      <Reveal>
        <p className="max-w-[22ch] text-[clamp(1.75rem,4.6vw,4.5rem)] font-medium leading-[1.02] tracking-[-0.035em] text-fg sm:max-w-[26ch]">
          I build AI systems, and I like being close to the people who use them.
        </p>
      </Reveal>

      <Reveal className="mt-16 sm:mt-24 lg:ml-[25%]">
        <Note title="At work">
          At Hotbox I worked forward-deployed with customers, staying on their problem until a prospect became
          a customer. I take the work seriously: it should ship fast, hold up in production, and scale.
        </Note>
        <Note title="Outside work">
          I run marathons and I&apos;m training for an Ironman. I treat both the same way: show up every day,
          measure honestly, finish.
        </Note>
        <Note title="Tools">
          Python, TypeScript, LangChain, LangGraph, FAISS, FastAPI, React, React Native, PostgreSQL, AWS and
          Docker.
        </Note>
        <Note title="Education">
          DePauw University, Computer Science &amp; Data Science, 2026. Dean&apos;s List, 3× honoree.
          Salesforce Platform Developer I in progress.
        </Note>
      </Reveal>
    </section>
  );
}
