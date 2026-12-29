"use client";

import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { isTarget } from "@/lib/navigate";

const link =
  "font-medium text-fg underline decoration-fg/35 underline-offset-[3px] transition-colors duration-200 hover:decoration-fg";

/** Closes whatever Markdown is still being written, so half-typed syntax never shows. */
function settle(text: string) {
  const tidy = text.replace(/\[([^\][]*)(\](\([^)]*)?)?$/, "$1").replace(/(^|\s)(\*{1,2}|[-+#]+|\d+\.)$/, "$1");
  return (tidy.match(/\*\*/g)?.length ?? 0) % 2 ? `${tidy.trimEnd()}**` : tidy;
}

export default function Answer({
  text,
  streaming,
  onOpen,
}: {
  text: string;
  streaming: boolean;
  onOpen: (target: string) => void;
}) {
  const components: Components = {
    p: ({ children }) => <p className="my-3 first:mt-0 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="my-3 space-y-1.5 first:mt-0 last:mb-0">{children}</ul>,
    ol: ({ children }) => (
      <ol className="my-3 list-decimal space-y-1.5 pl-5 marker:text-dim first:mt-0 last:mb-0">{children}</ol>
    ),
    li: ({ children }) => (
      <li className="[ul>&]:relative [ul>&]:pl-4 [ul>&]:before:absolute [ul>&]:before:left-0 [ul>&]:before:top-[0.7em] [ul>&]:before:h-px [ul>&]:before:w-2 [ul>&]:before:bg-dim">
        {children}
      </li>
    ),
    strong: ({ children }) => <strong className="font-semibold text-fg">{children}</strong>,
    code: ({ children }) => (
      <code className="break-words bg-fg/10 px-1 py-0.5 font-mono text-[0.85em] text-fg">{children}</code>
    ),
    pre: ({ children }) => (
      <pre className="my-3 overflow-x-auto border border-line bg-ink p-3 text-[13px] leading-snug [&_code]:bg-transparent [&_code]:p-0">
        {children}
      </pre>
    ),
    table: ({ children }) => (
      <div className="my-3 overflow-x-auto">
        <table className="w-full text-left text-sm [&_td]:border-t [&_td]:border-line [&_td]:py-1.5 [&_td]:pr-4 [&_th]:pb-1.5 [&_th]:pr-4 [&_th]:font-semibold">
          {children}
        </table>
      </div>
    ),
    hr: () => <hr className="my-4 border-line" />,
    a: ({ href = "", children }) => {
      if (!href) return <>{children}</>; // an address Markdown refused as unsafe
      const target = href.startsWith("#") ? href.slice(1) : "";
      if (target) {
        return isTarget(target) ? (
          <button type="button" onClick={() => onOpen(target)} className={`${link} text-left`}>
            {children}
          </button>
        ) : (
          <>{children}</>
        );
      }
      return (
        <a
          href={href}
          className={`${link} break-words`}
          {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {children}
        </a>
      );
    },
    // A short answer has no use for real headings
    ...Object.fromEntries(
      (["h1", "h2", "h3", "h4", "h5", "h6"] as const).map((tag) => [
        tag,
        ({ children }: { children?: React.ReactNode }) => (
          <p className="mb-1.5 mt-4 font-semibold text-fg first:mt-0">{children}</p>
        ),
      ]),
    ),
  };

  return (
    <div className="text-[15px] leading-[1.55] text-fg/85">
      <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={components}>
        {streaming ? settle(text) : text}
      </Markdown>
    </div>
  );
}
