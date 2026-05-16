import { useState } from "react";

interface Props {
  value: string;
  label?: string;
  className?: string;
}

export function CopyButton({ value, label = "Copy", className = "" }: Props) {
  const [copied, setCopied] = useState(false);

  async function onClick() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Older browsers / file:// — fall back to a hidden textarea.
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={copied ? "Copied" : label}
      className={
        "inline-flex items-center gap-1 rounded border border-ink-200 bg-white/80 px-2 py-1 " +
        "text-xs font-medium text-ink-600 backdrop-blur hover:bg-white hover:text-ink-900 " +
        "transition-colors " + className
      }
    >
      {copied ? "Copied ✓" : label}
    </button>
  );
}

/** Wrap a code block to overlay a copy button in the top-right corner. */
export function CopyableCode({ value, language = "bash" }: { value: string; language?: string }) {
  return (
    <div className="relative group">
      <pre className="code overflow-x-auto whitespace-pre-wrap text-xs p-3 pr-20">{value}</pre>
      <span className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <CopyButton value={value} />
      </span>
      <span className="sr-only">language: {language}</span>
    </div>
  );
}
