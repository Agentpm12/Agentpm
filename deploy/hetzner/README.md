# Deploying to a Hetzner VPS (or any Debian/Ubuntu box)

The self-hosted path. Cheaper than Fly at any real scale, more control,
no platform lock-in.

## Recommended VPS

- **Hetzner CX22** (Falkenstein/Ashburn/Helsinki), ~€4.50/month, 4 GB RAM,
  2 vCPUs, 40 GB SSD. Plenty for tens of thousands of skills.
- Ubuntu 22.04 or 24.04.

## One-shot install

After spinning up a fresh Ubuntu box and pointing your DNS at it
(A/AAAA records for `skillpack.dev` → server IP), run:

```bash
ssh root@<your-server-ip>
export SKILLPACK_DOMAIN=skillpack.dev
curl -fsSL https://raw.githubusercontent.com/Agentpm12/Agentpm/main/deploy/hetzner/install.sh | sudo -E bash
```

That script:

1. Installs Node 20, pnpm, Caddy (for HTTPS)
2. Creates a hardened `skillpack` system user
3. Clones the repo into `/opt/skillpack` and builds
4. Installs the systemd unit and starts the service
5. Drops a Caddyfile that terminates TLS and proxies `/v1/*` to the
   Node process on `127.0.0.1:3030`
6. Configures UFW to allow ports 22, 80, 443

When the script finishes you should see `==> Done. Health check: ok` and
your registry is live at `https://skillpack.dev`.

## Updating

From the server:

```bash
sudo /opt/skillpack/deploy/hetzner/update.sh
```

From GitHub Actions: `.github/workflows/deploy-hetzner.yml` SSHes in
and runs `update.sh` on push to `main`. You'll need to set these repo
secrets:

| Secret              | Value                                                 |
| ------------------- | ----------------------------------------------------- |
| `HETZNER_HOST`      | server IP or hostname                                 |
| `HETZNER_USER`      | a sudoer user (typically `root` or a deploy user)     |
| `HETZNER_SSH_KEY`   | the private key, contents of `~/.ssh/id_ed25519`      |
| `HETZNER_SSH_PORT`  | (optional) custom SSH port — defaults to 22           |

## Layout on disk

| Path                                | Contents                            |
| ----------------------------------- | ----------------------------------- |
| `/opt/skillpack`                    | Git checkout + built code           |
| `/var/lib/skillpack`                | SQLite DB + tarballs (`data/`)      |
| `/etc/systemd/system/skillpack.service` | Service unit                    |
| `/etc/caddy/Caddyfile`              | Reverse proxy + auto-HTTPS          |
| `/var/log/caddy/skillpack.log`      | Access log                          |

## Sanity checks

```bash
systemctl status skillpack            # is the service up?
journalctl -u skillpack -f            # tail application logs
curl -fsS https://skillpack.dev/v1/health
sudo -u skillpack node -e "console.log(require('better-sqlite3'))"  # binding ok?
```

## Backing up

The only stateful thing is `/var/lib/skillpack`. A nightly:

```bash
0 4 * * *  root  tar czf /var/backups/skillpack-$(date +\%F).tgz /var/lib/skillpack
```

…plus rsync to off-box storage is enough. The DB uses WAL mode so the
tar is consistent.

## Rollback

```bash
cd /opt/skillpack
git log --oneline -10
sudo git reset --hard <previous-sha>
sudo /opt/skillpack/deploy/hetzner/update.sh
```

## Hardening notes

The systemd unit already runs the service as an unprivileged user with
NoNewPrivileges, ProtectSystem=strict, and a narrow CapabilityBoundingSet.
The only writable path is `/var/lib/skillpack`. Caddy handles TLS, so
the Node process never sees public traffic directly.

For a real public deployment: also set up `fail2ban`, disable password
SSH (key-only), and configure unattended-upgrades.
