import React from "react";
import type { HTMLAttributes } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CheckIcon, CopyIcon } from "../components/Icons";

export function renderableMarkdown(value: string) {
  return value.replace(/\\([`*_])/g, "$1");
}

export function CodeBlockPre({ children, ...rest }: HTMLAttributes<HTMLPreElement>) {
  const preRef = React.useRef<HTMLPreElement>(null);
  const [copied, setCopied] = React.useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(preRef.current?.textContent || "");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* Clipboard unavailable — selection still works. */ }
  }
  const codeChild = Array.isArray(children) ? children.find((child) => child !== null && typeof child === "object") : children;
  const lang = (codeChild !== null && typeof codeChild === "object" && "props" in codeChild
    ? (codeChild as { props?: { className?: string } }).props?.className
    : undefined)?.match(/language-([\w-]+)/)?.[1];
  return (
    <div className="code-block">
      <div className="code-block-bar"><span className="code-block-lang">{lang || "code"}</span><button type="button" className={`code-copy-button ${copied ? "is-copied" : ""}`} onClick={() => void copy()} aria-label="Copy code">{copied ? <><CheckIcon size={12} /> Copied</> : <><CopyIcon size={12} /> Copy</>}</button></div>
      <pre ref={preRef} {...rest}>{children}</pre>
    </div>
  );
}

const markdownComponents = {
  a: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
    const external = Boolean(href && /^(https?:)?\/\//.test(href));
    return <a href={href} {...rest} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>{children}</a>;
  },
  pre: CodeBlockPre,
};

export function MarkdownText({ value }: { value: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{renderableMarkdown(value)}</ReactMarkdown>;
}
