# Deploying to Fly.io

The simplest path to a public Skillpack instance.

## Prereqs

- A Fly.io account (`fly auth signup`) — no credit card needed for the free tier
- `flyctl` installed: https://fly.io/docs/flyctl/install/

## First deploy

```bash
# 1. Pick an app name and region (don't deploy yet)
fly launch --no-deploy --copy-config

# 2. Create the persistent volume for SQLite + skill tarballs
fly volumes create skillpack_data --size 3 --region <your-region>

# 3. Lock down CORS to your real frontend domain (optional)
fly secrets set SKILLPACK_CORS=https://skillpack.dev

# 4. Ship it
fly deploy
```

## Verifying

```bash
fly status
fly logs
curl https://<your-app>.fly.dev/v1/health
```

## Updating

Every push to `main` redeploys automatically via
`.github/workflows/deploy-fly.yml` — see that file for the GitHub
Actions secret you need to set (`FLY_API_TOKEN`).

To deploy manually:

```bash
fly deploy
```

## Cost

A shared-cpu-1x machine with 1 GB RAM + a 3 GB volume sits in the free
allowance (3 machines × 256 MB free; the larger machine is ~$2/month).
Auto-stop is configured, so idle traffic costs nothing.

## Sizing notes

- The local embedding model needs ~250 MB resident memory. If you bump
  traffic and see OOMs, raise `memory` in `fly.toml` to `2gb`.
- The volume holds SQLite (~negligible until you have thousands of
  skills) and gzipped tarballs (~1–5 KB each). 3 GB lasts a long time.

## Custom domain

```bash
fly certs add skillpack.dev
fly certs add www.skillpack.dev
# Then add the AAAA/A records Fly tells you to.
```

Once HTTPS is green, point the web UI build at this domain by setting
`VITE_API_BASE=https://skillpack.dev` at build time (or just deploy the
SPA on Fly too — see `packages/web` README).
