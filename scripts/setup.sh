#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f .env ]] || { echo 'Copy .env.example to .env and set HUB_HOST.' >&2; exit 1; }
docker compose config --no-env-resolution --quiet
if [[ ${1:-} != --offline ]]; then docker compose --profile images pull; fi
hub_image=$(awk '/^  hub:/{found=1;next} found && /^    image:/{print $2;exit}' compose.yaml)
[[ -n "$hub_image" ]] || { echo 'Hub image not found in compose.yaml.' >&2; exit 1; }
hub_project=$(docker compose config --no-env-resolution --format json | docker run --rm -i --pull never --network none --entrypoint node "$hub_image" -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0,"utf8")).name)')
if [[ ! -f state/install.json ]]; then
  [[ -z $(docker ps -aq --filter "label=com.docker.compose.project=$hub_project") ]] || { echo 'Existing installation; use the migration guide.' >&2; exit 1; }
  for volume in hub-data identity-db caddy-data caddy-config; do
    if docker volume inspect "${hub_project}_${volume}" >/dev/null 2>&1; then echo 'Existing volumes; use the migration guide.' >&2; exit 1; fi
  done
fi
docker compose config --no-env-resolution --format json | docker run --rm -i --pull never --network none --user "$(id -u):$(id -g)" -v "$PWD:/setup" -w /setup --entrypoint node "$hub_image" scripts/init.cjs
docker compose config --quiet
docker compose up -d --no-deps --no-build --pull never gateway
ready=false
for ((attempt=0;attempt<60;attempt++)); do
  if docker compose exec -T gateway test -s /data/caddy/pki/authorities/local/root.crt >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
[[ "$ready" == true ]] || { echo 'CA not ready; inspect gateway logs.' >&2; exit 1; }
docker compose exec -T gateway cat /data/caddy/pki/authorities/local/root.crt > state/ca/root.crt
chmod 644 state/ca/root.crt
docker compose up -d --no-build --pull never --wait --wait-timeout 360
docker run --rm -i --pull never --network "${hub_project}_control" --user "$(id -u):$(id -g)" -v "$PWD:/setup" -w /setup --entrypoint node "$hub_image" scripts/admin.cjs
docker compose up -d --no-build --pull never --wait --wait-timeout 360
docker compose exec -T hub node -e 'const u=process.env.MARIMOHUB_AUTH_OIDC_ISSUER;fetch(u+"/.well-known/openid-configuration").then(async r=>{if(!r.ok||(await r.json()).issuer!==u)process.exit(1)}).catch(()=>process.exit(1))'
docker compose ps
printf 'SETUP PASSED\nPasswords: state/*-password.txt\nBrowser CA: state/ca/root.crt\n'
