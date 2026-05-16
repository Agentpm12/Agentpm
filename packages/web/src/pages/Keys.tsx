import { useState } from "react";
import { generateKeypair, type Keypair } from "@skillpack/shared";

export function KeysPage() {
  const [kp, setKp] = useState<Keypair | null>(null);
  const [gen, setGen] = useState(false);
  const [revealed, setRevealed] = useState(false);

  async function generate() {
    setGen(true);
    try {
      const next = await generateKeypair();
      setKp(next);
      setRevealed(false);
    } finally {
      setGen(false);
    }
  }

  return (
    <article className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Keys</h1>
        <p className="text-sm text-ink-600">
          Skillpack identities are Ed25519 keypairs. Generate one in your browser to inspect the format, or use{" "}
          <code className="code">skillpack init</code> on the command line for the canonical flow.
        </p>
      </header>

      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Browser keygen (preview only)</h2>
          <button className="btn-ghost" onClick={generate} disabled={gen}>
            {gen ? "Generating…" : kp ? "Regenerate" : "Generate"}
          </button>
        </div>
        {!kp && (
          <p className="text-sm text-ink-400">
            Keys generated here are not saved anywhere. Refresh the page and they're gone.
          </p>
        )}
        {kp && (
          <dl className="space-y-2 text-sm font-mono">
            <Field label="public key" value={kp.publicKey} mono />
            <div>
              <div className="text-ink-400 text-xs uppercase tracking-wide mb-1">private key</div>
              {revealed ? (
                <code className="code block break-all p-2 text-xs">{kp.privateKey}</code>
              ) : (
                <button className="btn-ghost text-xs" onClick={() => setRevealed(true)}>
                  Reveal private key
                </button>
              )}
              <p className="text-xs text-ink-400 mt-1">
                Never share this. Anyone with it can publish under your handle forever.
              </p>
            </div>
          </dl>
        )}
      </div>

      <div className="card text-sm space-y-2">
        <h2 className="text-sm font-semibold">Where the CLI stores your keys</h2>
        <ul className="list-disc list-inside text-ink-600">
          <li>macOS / Linux: <code className="code">~/.skillpack/keys.json</code></li>
          <li>Windows: <code className="code">%USERPROFILE%\.skillpack\keys.json</code></li>
          <li>Override with the <code className="code">SKILLPACK_HOME</code> env var.</li>
        </ul>
      </div>
    </article>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-ink-400 text-xs uppercase tracking-wide mb-1">{label}</div>
      <code className={`code block break-all p-2 text-xs ${mono ? "font-mono" : ""}`}>{value}</code>
    </div>
  );
}
