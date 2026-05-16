import { useEffect, useState } from "react";
import { codeToHtml } from "shiki";
import { CopyButton } from "./CopyButton.js";

interface Props {
  manifest: unknown;
  lang?: "json" | "yaml";
}

export function ManifestViewer({ manifest, lang = "json" }: Props) {
  const source =
    typeof manifest === "string" ? manifest : JSON.stringify(manifest, null, 2);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    codeToHtml(source, { lang, theme: "github-light" })
      .then((rendered) => { if (!cancelled) setHtml(rendered); })
      .catch((e) => { if (!cancelled) setError(String(e)); });
    return () => { cancelled = true; };
  }, [source, lang]);

  return (
    <div className="relative group rounded-lg border border-ink-200 overflow-hidden">
      <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <CopyButton value={source} label="Copy manifest" />
      </div>
      {html ? (
        <div
          className="text-xs leading-relaxed [&_pre]:!p-4 [&_pre]:!m-0 [&_pre]:!bg-white [&_pre]:overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="text-xs p-4 m-0 bg-white overflow-x-auto">
          {error ?? source}
        </pre>
      )}
    </div>
  );
}
