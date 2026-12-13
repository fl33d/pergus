import type { CSSProperties } from "react";

/* Pergus provider brand marks — small hand-drawn 16x16 vector glyphs with
   restrained authentic brand colour accents, matched from model/provider/
   gateway text. Purposeful micro-colour only; fallback is a monochrome
   stacked-models glyph in currentColor. */

export type BrandKey =
  | "google" | "anthropic" | "openai" | "nvidia" | "meta"
  | "qwen" | "mistral" | "deepseek" | "groq" | "openrouter" | "fallback";

export function brandKeyFor(...parts: Array<string | undefined>): BrandKey {
  const hay = parts.filter(Boolean).join(" ").toLowerCase();
  if (/openrouter|open-router/.test(hay)) return "openrouter";
  if (/google|gemini|groksearch|googlesearch/.test(hay)) return "google";
  if (/anthropic|claude/.test(hay)) return "anthropic";
  if (/openai|gpt|chatgpt|o1-|o3-|codex/.test(hay)) return "openai";
  if (/nvidia|nemotron/.test(hay)) return "nvidia";
  if (/meta|llama/.test(hay)) return "meta";
  if (/qwen|qwq|tongyi/.test(hay)) return "qwen";
  if (/mistral|mixtral|codestral/.test(hay)) return "mistral";
  if (/deepseek/.test(hay)) return "deepseek";
  if (/groq/.test(hay)) return "groq";
  return "fallback";
}

function strokes(children: React.ReactNode, size: number, className?: string, style?: CSSProperties) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function BrandIcon({
  name,
  provider,
  gateway,
  size = 16,
  className,
  style,
}: {
  name?: string;
  provider?: string;
  gateway?: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const key = brandKeyFor(name, provider, gateway);
  switch (key) {
    case "google":
      return strokes(<>
        <path d="M8 3a5 5 0 0 1 3.6 1.6" stroke="#4285F4" />
        <path d="M13 8a5 5 0 0 1-1.5 3.5" stroke="#34A853" />
        <path d="M8 13a5 5 0 0 1-4.1-2.2" stroke="#FBBC05" />
        <path d="M3.4 5.6A5 5 0 0 1 8 3" stroke="#EA4335" />
        <path d="M8 8h5" stroke="#4285F4" />
      </>, size, className, style);
    case "anthropic":
      return strokes(<>
        <path d="M8 8 8 2.2M8 8l4.6-3.4M8 8l5.4 1.8M8 8l3.8 4.4M8 8l-3.8 4.4M8 8 2.6 9.8M8 8 3.4 4.6M8 8 8 13.8" stroke="#D97757" />
        <circle cx="8" cy="8" r="1.1" fill="#D97757" stroke="none" />
      </>, size, className, style);
    case "openai":
      return strokes(<>
        <path d="M8 2.2 13.2 5.2v5.6L8 13.8 2.8 10.8V5.2Z" stroke="#10A37F" />
        <circle cx="8" cy="8" r="2.1" stroke="#10A37F" />
      </>, size, className, style);
    case "nvidia":
      return strokes(<>
        <path d="M2.2 8c1.7-3.1 3.7-3.1 5.4 0-1.7 3.1-3.7 3.1-5.4 0Z" stroke="#76B900" />
        <path d="M13.8 8c-1.7-3.1-3.7-3.1-5.4 0 1.7 3.1 3.7 3.1 5.4 0Z" stroke="#76B900" />
        <circle cx="8" cy="8" r="1.2" fill="#76B900" stroke="none" />
      </>, size, className, style);
    case "meta":
      return strokes(<path d="M5.2 5.4C3.4 5.4 2.2 6.5 2.2 8s1.2 2.6 3 2.6c2.5 0 3.3-5.2 5.8-5.2 1.8 0 3 1.1 3 2.6s-1.2 2.6-3 2.6c-2.5 0-3.3-5.2-5.8-5.2Z" stroke="#0082FB" />, size, className, style);
    case "qwen":
      return strokes(<>
        <path d="M8 2.2 13.2 5.2v5.6L8 13.8 2.8 10.8V5.2Z" stroke="#6E56CF" />
        <path d="M8 5.4 10.6 6.9v2.2L8 10.6 5.4 9.1V6.9Z" fill="#6E56CF" stroke="none" opacity="0.85" />
      </>, size, className, style);
    case "mistral":
      return strokes(<>
        <rect x="2.8" y="2.8" width="2.8" height="10.4" fill="#F59E0B" stroke="none" />
        <rect x="6.6" y="5.2" width="2.8" height="8" fill="#F59E0B" stroke="none" />
        <rect x="10.4" y="7.6" width="2.8" height="5.6" fill="#F59E0B" stroke="none" />
      </>, size, className, style);
    case "deepseek":
      return strokes(<path d="M2.4 10.4c1.8-4 5.8-5.8 9.2-4.6-.4 1.9-1 2.9-1.1 3 1.7-.2 2.9-.8 3.9-1.9.3 2.6-1.1 5.1-3.6 6.1-2.8 1.1-6.6.2-8.4-2.6Z" stroke="#3B82F6" />, size, className, style);
    case "groq":
      return strokes(<>
        <path d="m3 4.4 3.4 1.8L3 8M3 8l3.4 1.8L3 11.6" stroke="#F55036" />
        <path d="M8.2 4.4 12 6.4l-3.2 1.8M8.2 8l3.8 2-3.2 1.8" stroke="#F55036" opacity="0.7" />
      </>, size, className, style);
    case "openrouter":
      return strokes(<>
        <circle cx="4" cy="3.6" r="1.4" stroke="#8B5CF6" />
        <circle cx="12" cy="3.6" r="1.4" stroke="#8B5CF6" />
        <path d="M4 5v2.6c0 1.9 1.6 3 4 3s4-1.1 4-3V5M8 10.6v3" stroke="#8B5CF6" />
      </>, size, className, style);
    default:
      return strokes(<>
        <path d="M8 2.4 14 5.4 8 8.4 2 5.4Z" stroke="currentColor" />
        <path d="m2 8.4 6 3 6-3M2 11.4l6 3 6-3" stroke="currentColor" />
      </>, size, className, style);
  }
}
