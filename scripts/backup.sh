#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
[[ -f state/install.json ]] || { echo 'Installation not initialized.' >&2; exit 1; }
hub_image=$(docker compose images -q hub)
[[ -n "$hub_image" ]] || { echo 'Hub container not found.' >&2; exit 1; }
project=$(docker compose config --no-env-resolution --format json | docker run --rm -i --pull never --network none --entrypoint node "$hub_image" -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0,"utf8")).name)')
folder="backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p backups
mkdir "$folder"
trap 'docker compose start identity hub gateway >/dev/null' EXIT
docker compose stop gateway hub identity
docker compose exec -T identity-db pg_dump -U keycloak -d keycloak -Fc > "$folder/database.dump"
for volume in hub-data caddy-data caddy-config; do
  docker run --rm --pull never --network none -v "${project}_${volume}:/data:ro" --entrypoint tar "$hub_image" -C /data -czf - . > "$folder/$volume.tgz"
done
tar -czf "$folder/config.tgz" .env state compose.yaml config/Caddyfile
(cd "$folder"; if command -v sha256sum >/dev/null; then sha256sum *.tgz *.dump; else shasum -a 256 *.tgz *.dump; fi) > "$folder/SHA256SUMS"
printf 'Backup: %s\n' "$folder"
