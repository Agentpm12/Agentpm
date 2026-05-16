import { CopyableCode } from "../components/CopyButton.js";

export function PublishPage() {
  return (
    <article className="prose max-w-none space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Publish a skill</h1>
        <p className="text-ink-600 text-sm">
          Skills are signed locally and uploaded to the registry. No account, no email — just a keypair.
        </p>
      </header>

      <Step n={1} title="Install the CLI">
        <CopyableCode value="npm i -g @skillpack/cli" />
      </Step>

      <Step n={2} title="Generate an identity">
        <CopyableCode value="skillpack init" />
        <p className="text-sm text-ink-600">
          This writes <code className="code">~/.skillpack/keys.json</code>. The first 12 hex chars of your public key
          become your <em>author handle</em>. Treat the private key like an SSH key — anyone holding it can publish
          under your name.
        </p>
      </Step>

      <Step n={3} title="Write a skill.json">
        <CopyableCode
          language="json"
          value={`{
  "name": "deploy-to-staging",
  "version": "1.0.0",
  "description": "Builds the current branch and pushes it to the staging cluster.",
  "trigger_patterns": ["deploy to staging", "push to staging"],
  "frameworks": ["hermes", "openclaw", "generic"],
  "parameters": {
    "branch": { "type": "string", "default": "HEAD" }
  },
  "tools_required": ["shell", "docker"],
  "steps": [
    { "tool": "shell", "action": "git push origin {{branch}}:staging" },
    { "tool": "shell", "action": "kubectl rollout status deploy/api -n staging" }
  ]
}`}
        />
        <p className="text-sm text-ink-600">
          You don't need to fill in <code className="code">author_pubkey</code> or
          <code className="code">signature</code>; the CLI adds them at publish time.
        </p>
      </Step>

      <Step n={4} title="Publish">
        <CopyableCode value="skillpack publish ./skill.json" />
        <p className="text-sm text-ink-600">
          The CLI canonicalizes the manifest, signs it with your private key, and POSTs it to the registry.
          The server re-verifies the signature before accepting the upload.
        </p>
      </Step>

      <Step n={5} title="Install on another machine">
        <CopyableCode
          value={`skillpack install <handle>/deploy-to-staging
# verifies signature, drops into ~/.skillpack/skills/`}
        />
      </Step>

      <div className="card text-sm">
        <strong>Naming is first-come.</strong> The first key to publish{" "}
        <code className="code">&lt;handle&gt;/name</code> owns it. Subsequent versions must be signed by the same key.
      </div>
    </article>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold flex items-center gap-2">
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-ink-900 text-white text-xs">
          {n}
        </span>
        {title}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
