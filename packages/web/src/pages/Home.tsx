import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { search } from "../api.js";
import type { SkillRecord } from "@skillpack/shared";

const FRAMEWORKS = ["", "hermes", "openclaw", "openhuman", "generic"];

export function HomePage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const fw = params.get("framework") ?? "";
  const [results, setResults] = useState<SkillRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    search(q, fw || undefined, 30)
      .then((r) => { if (!cancelled) setResults(r.results); })
      .catch((e) => { if (!cancelled) setError(String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [q, fw]);

  const empty = useMemo(() => !loading && results.length === 0, [loading, results]);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Find skills your agent can run</h1>
        <p className="text-ink-600 text-sm">
          Search the registry by keyword or intent. Every skill is signed and framework-agnostic.
        </p>
      </div>

      <form
        className="flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const next = new URLSearchParams();
          const newQ = String(fd.get("q") ?? "");
          const newFw = String(fd.get("framework") ?? "");
          if (newQ) next.set("q", newQ);
          if (newFw) next.set("framework", newFw);
          setParams(next);
        }}
      >
        <input
          className="input flex-1"
          name="q"
          defaultValue={q}
          placeholder="e.g. 'deploy to staging', 'summarize a slack thread'…"
          autoFocus
        />
        <select className="input sm:w-40" name="framework" defaultValue={fw}>
          {FRAMEWORKS.map((f) => (
            <option key={f} value={f}>{f || "any framework"}</option>
          ))}
        </select>
        <button className="btn" type="submit">Search</button>
      </form>

      {error && <div className="card text-red-700 text-sm">{error}</div>}

      <div className="space-y-3">
        {loading && <div className="text-ink-400 text-sm">Searching…</div>}
        {empty && !q && (
          <div className="card text-sm text-ink-600">
            No skills published yet. Try <code className="code">pnpm seed</code> from the repo root to load the
            example skills, or follow the <Link to="/publish">publish guide</Link>.
          </div>
        )}
        {empty && q && (
          <div className="card text-sm text-ink-600">No matches for “{q}”.</div>
        )}
        {results.map((r) => <SkillCard key={`${r.author}/${r.name}@${r.version}`} record={r} />)}
      </div>
    </div>
  );
}

function SkillCard({ record }: { record: SkillRecord }) {
  return (
    <Link
      to={`/s/${record.author}/${record.name}`}
      className="card block no-underline hover:border-ink-400 transition-colors"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="font-mono text-sm">
          <span className="text-ink-400">{record.author}/</span>
          <span className="font-semibold">{record.name}</span>
          <span className="text-ink-400">@{record.version}</span>
        </div>
        <div className="flex gap-1 flex-wrap justify-end">
          {record.frameworks.map((f) => <span key={f} className="pill">{f}</span>)}
        </div>
      </div>
      <p className="mt-2 text-sm text-ink-800">{record.description}</p>
      {record.trigger_patterns.length > 0 && (
        <p className="mt-2 text-xs text-ink-400 font-mono truncate">
          triggers: {record.trigger_patterns.slice(0, 3).join("  ·  ")}
        </p>
      )}
    </Link>
  );
}
