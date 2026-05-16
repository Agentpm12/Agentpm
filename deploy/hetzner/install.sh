#!/usr/bin/env bash
# Provision a fresh Hetzner (or any Debian/Ubuntu) VPS to host Skillpack.
#
# Run as root on a clean Ubuntu 22.04+ box:
#   curl -fsSL https://raw.githubusercontent.com/Agentpm12/Agentpm/main/deploy/hetzner/install.sh | sudo bash
#
# Or copy the repo over first and run ./install.sh from this directory.

set -euo pipefail

DOMAIN="${SKILLPACK_DOMAIN:-skillpack.dev}"
USER="skillpack"
ROOT="/opt/skillpack"
DATA="/var/lib/skillpack"
REPO="https://github.com/Agentpm12/Agentpm.git"
BRANCH="${SKILLPACK_BRANCH:-main}"

log() { printf "\033[1;32m==> %s\033[0m\n" "$*"; }
die() { printf "\033[1;31merror: %s\033[0m\n" "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run as root (or with sudo)"

log "Installing base packages…"
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  curl ca-certificates git ufw build-essential python3 \
  debian-keyring debian-archive-keyring apt-transport-https

log "Installing Node 20…"
if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(\".\")[0]')" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
corepack enable
corepack prepare pnpm@9.0.0 --activate

log "Installing Caddy (reverse proxy with auto-HTTPS)…"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

log "Creating service user $USER…"
id -u "$USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "/home/$USER" --shell /usr/sbin/nologin "$USER"

log "Cloning Skillpack into $ROOT…"
if [[ -d "$ROOT/.git" ]]; then
  git -C "$ROOT" fetch origin "$BRANCH"
  git -C "$ROOT" reset --hard "origin/$BRANCH"
else
  git clone --branch "$BRANCH" --depth 1 "$REPO" "$ROOT"
fi
chown -R "$USER:$USER" "$ROOT"

log "Building Skillpack…"
sudo -u "$USER" -H bash -c "cd $ROOT && pnpm install --frozen-lockfile=false --filter './packages/shared...' --filter './packages/server...'"
sudo -u "$USER" -H bash -c "cd $ROOT && pnpm --filter @skillpack/shared build && pnpm --filter @skillpack/server build"

log "Preparing data directory…"
install -d -o "$USER" -g "$USER" -m 750 "$DATA"

log "Writing systemd unit…"
install -m 644 "$ROOT/deploy/hetzner/skillpack.service" /etc/systemd/system/skillpack.service

log "Writing Caddyfile (domain: $DOMAIN)…"
sed "s|{{DOMAIN}}|$DOMAIN|g" "$ROOT/deploy/hetzner/Caddyfile" > /etc/caddy/Caddyfile

log "Configuring firewall…"
ufw allow OpenSSH || true
ufw allow 80/tcp || true
ufw allow 443/tcp || true
yes | ufw enable || true

log "Starting services…"
systemctl daemon-reload
systemctl enable --now skillpack.service
systemctl reload caddy || systemctl restart caddy

log "Done. Health check:"
sleep 2
curl -fsS "http://127.0.0.1:3030/v1/health" || die "service did not come up — check: journalctl -u skillpack -e"

cat <<EOF

  Public URL once DNS is pointed at this server:
    https://$DOMAIN

  Useful commands:
    systemctl status skillpack
    journalctl -u skillpack -f
    systemctl reload caddy

  To deploy an update:
    sudo /opt/skillpack/deploy/hetzner/update.sh

EOF
