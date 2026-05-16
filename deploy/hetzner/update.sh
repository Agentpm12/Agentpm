#!/usr/bin/env bash
# Pull latest main and restart the Skillpack service.
# Idempotent; safe to run from a cron or GitHub Actions deploy job.

set -euo pipefail

ROOT="/opt/skillpack"
USER="skillpack"
BRANCH="${SKILLPACK_BRANCH:-main}"

[[ $EUID -eq 0 ]] || { echo "run as root (or with sudo)"; exit 1; }

cd "$ROOT"

echo "==> Fetching $BRANCH…"
git fetch origin "$BRANCH"
BEFORE=$(git rev-parse HEAD)
git reset --hard "origin/$BRANCH"
AFTER=$(git rev-parse HEAD)

if [[ "$BEFORE" == "$AFTER" ]]; then
  echo "==> Already at $AFTER — nothing to do."
  exit 0
fi

echo "==> Building…"
chown -R "$USER:$USER" "$ROOT"
sudo -u "$USER" -H bash -c "cd $ROOT && pnpm install --frozen-lockfile=false --filter './packages/shared...' --filter './packages/server...'"
sudo -u "$USER" -H bash -c "cd $ROOT && pnpm --filter @skillpack/shared build && pnpm --filter @skillpack/server build"

echo "==> Restarting service…"
systemctl restart skillpack
sleep 2
curl -fsS "http://127.0.0.1:3030/v1/health" >/dev/null

echo "==> Deployed $AFTER"
