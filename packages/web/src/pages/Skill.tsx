import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadUrl, getManifest, getSkill } from "../api.js";
import type { SignedSkillManifest, SkillRecord } from "@skillpack/shared";
import { CopyableCode } from "../components/CopyButton.js";
import { ManifestViewer } from "../components/ManifestViewer.js";

export function SkillPage() {
  const { author, name, version } = useParams<{ author: string; name: string; version?: string }>();
  const [manifest, setManifest] = useState<SignedSkillManifest | null>(null);
  const [versions, setVersions] = useState<SkillRecord[]>([]);
  const [latest, setLatest] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<{ total: number } | null>(null);

  useEffect(() => {
    if (!author || !name) return;
    let cancelled = false;
    getSkill(author, name)
      .then(async (info) => {
        if (cancelled) return;
        setVersions(info.versions);
        setLatest(info.latest);
        setDownloads((info as { downloads?: { total: number } }).downloads ?? null);
        const v = version ?? info.latest;
        const m = await getManifest(author, name, v);
        if (!cancelled) setManifest(m);
      })
      .catch((e) => { if (!cancelled) setError(String(e)); });
    return () => { cancelled = true; };
  }, [author, name, version]);

  if (error) return <div className="card text-red-700 text-sm">{error}</div>;
  if (!manifest) return <div className="text-ink-400 text-sm">Loading…</div>;

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <div className="font-mono text-sm text-ink-400">
          <Link to="/">~/registry</Link> / {manifest.author_pubkey.slice(0, 18)}…
        </div>
        <h1 className="text-2xl font-semibold font-mono">
          {author}/<span className="text-ink-900">{name}</span>
          <span className="text-ink-400">@{manifest.version}</span>
        </h1>
        <p className="text-ink-800">{manifest.description}</p>
        <div className="flex flex-wrap gap-1 pt-1">
          {manifest.frameworks.map((f) => <span key={f} className="pill">{f}</span>)}
          {manifest.tags?.map((t) => <span key={t} className="pill">#{t}</span>)}
        </div>
      </header>

      <section className="card space-y-2">
        <h2 className="text-sm font-semibold">Install</h2>
        <CopyableCode
          value={`skillpack install ${author}/${name}${version ? `@${version}` : ""}`}
        />
        <p className="text-xs text-ink-400">
          The CLI verifies the ed25519 signature against{" "}
          <span className="font-mono">{manifest.author_pubkey.slice(0, 30)}…</span>
          {downloads && downloads.total > 0 && (
            <> · {downloads.total.toLocaleString()} install{downloads.total === 1 ? "" : "s"}</>
          )}
        </p>
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-2">Trigger patterns</h2>
        <div className="card space-y-1 font-mono text-xs">
          {manifest.trigger_patterns.map((t, i) => <div key={i}>• {t}</div>)}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-2">Steps</h2>
        <ol className="card space-y-2 list-decimal list-inside text-sm">
          {manifest.steps.map((s, i) => (
            <li key={i}>
              {s.tool && <span className="code mr-2">{s.tool}</span>}
              <span>{s.description ?? s.action ?? "(step)"}</span>
            </li>
          ))}
        </ol>
      </section>

      {manifest.tools_required && manifest.tools_required.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold mb-2">Tools required</h2>
          <div className="flex flex-wrap gap-1">
            {manifest.tools_required.map((t) => <span key={t} className="pill">{t}</span>)}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold mb-2">Manifest</h2>
        <ManifestViewer manifest={manifest} />
      </section>

      {versions.length > 1 && (
        <section>
          <h2 className="text-sm font-semibold mb-2">Versions</h2>
          <ul className="card text-sm space-y-1">
            {[...versions].sort((a, b) => b.published_at - a.published_at).map((v) => (
              <li key={v.version}>
                <Link to={`/s/${author}/${name}/${v.version}`} className="font-mono">
                  @{v.version}
                </Link>
                {v.version === latest && <span className="pill ml-2">latest</span>}
                <span className="text-ink-400 text-xs ml-2">
                  {new Date(v.published_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="text-xs text-ink-400">
        <a href={downloadUrl(author!, name!, manifest.version)}>Download tarball</a>{" · "}
        signature: <span className="font-mono">{manifest.signature.slice(0, 24)}…</span>
      </section>
    </article>
  );
}
