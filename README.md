# Marimo Hub

Docker Compose. Python 3.15. Keycloak. Persistent storage.

Trusted notebook authors; the hub controls Docker.

## Install

Requires Linux AMD64, Docker and Compose 5.8+.

```bash
git clone https://github.com/pach812/marimohub.git
cd marimohub
cp .env.example .env
```

Set `HUB_HOST` in `.env` to the VM hostname. Set comma-separated `ALLOWED_EMAIL_DOMAINS`, keeping `hub.local` for the initial admin. Then:

```bash
docker login
bash scripts/setup.sh
```

- Hub: `https://HOST:8443/` — `admin`
- Users: `https://HOST:8443/auth/admin/master/console/` — `gestion-admin`
- Passwords: `state/*-password.txt`
- Browser CA: `state/ca/root.crt`

Trust the CA on the browser computer. Images require access to `pach812/apps`. Internal Hub and Keycloak requests bypass environment proxies.

## Operate

```bash
docker compose ps
docker compose stop
docker compose up -d --pull never --wait
```

## Update

Save notebooks and stop their sessions first. Keep `.env`, `state/` and the project name.

```bash
bash scripts/backup.sh
git pull
docker compose --profile images pull
docker compose up -d --no-build --pull never --wait
```

New notebook sessions use the sandbox in `compose.yaml`. Reuse its tag for compatible updates and update the digest after publishing.

## Reports

[Studio dashboards](docs/studio.md) use an optional Python 3.14 sandbox.

## Migrate

See [migration](docs/migration.md). Existing installations must be backed up before adoption; setup is for new installations.

## Build

```bash
docker build --platform linux/amd64 -f docker/Dockerfile.hub -t YOUR_HUB .
docker build --platform linux/amd64 -f docker/Dockerfile.sandbox -t YOUR_SANDBOX .
```

Build on a connected machine. Python dependencies update on rebuild. Deployment digests identify tested releases.

## Validation

Local AMD64-emulated checks passed: setup, both logins, notebook execution, persistence, backup and clean restore. Compose 5.8.0 parses the configuration. Native VM validation remains operator-run.

Based on [marimohub](https://github.com/marimo-team/marimohub).
