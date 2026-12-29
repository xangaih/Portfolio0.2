"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { show } from "@/lib/navigate";
import { useAgent } from "@/lib/use-agent";

// Only visitors who open the chat download it
const load = () => import("@/components/AskPanel");
const AskPanel = dynamic(load, { ssr: false });

export default function AskAgent() {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const agent = useAgent(() => setCompact(true));

  return (
    <>
      <motion.button
        ref={launcher}
        onClick={() => setOpen(true)}
        onPointerEnter={load}
        onFocus={load}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: open ? 0 : 1, scale: open ? 0.8 : 1 }}
        transition={{ delay: open || agent.turns.length ? 0 : 1, duration: 0.3 }}
        inert={open}
        aria-label="Ask about Khangai"
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-fg px-5 py-3.5 text-sm font-semibold text-ink shadow-lg shadow-black/15"
      >
        <Sparkles size={18} />
        <span className="hidden sm:inline">Ask about me</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <AskPanel
            agent={agent}
            compact={compact}
            onExpand={() => setCompact(false)}
            onOpen={(target) => {
              setCompact(true);
              show(target);
            }}
            onClose={() => {
              setOpen(false);
              // Once the button accepts focus again
              requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
