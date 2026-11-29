#!/usr/bin/env bash
set -euo pipefail
archive=$(cd "${1:?Usage: restore.sh BACKUP_DIRECTORY [--offline]}" && pwd)
cd "$(dirname "$0")/.."
[[ ! -e .env && ! -e state ]] || { echo 'Restore requires a fresh checkout.' >&2; exit 1; }
(cd "$archive"; if command -v sha256sum >/dev/null; then sha256sum -c SHA256SUMS; else shasum -a 256 -c SHA256SUMS; fi)
umask 077
tar -xzf "$archive/config.tgz"
if [[ ${2:-} != --offline ]]; then docker compose --profile images pull; fi
hub_image=$(awk '/^  hub:/{found=1;next} found && /^    image:/{print $2;exit}' compose.yaml)
[[ -n "$hub_image" ]] || { echo 'Hub image not found in compose.yaml.' >&2; exit 1; }
project=$(docker compose config --no-env-resolution --format json | docker run --rm -i --pull never --network none --entrypoint node "$hub_image" -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0,"utf8")).name)')
[[ -z $(docker ps -aq --filter "label=com.docker.compose.project=$project") ]] || { echo 'Existing project; restore cancelled.' >&2; exit 1; }
for volume in hub-data identity-db caddy-data caddy-config; do
  if docker volume inspect "${project}_${volume}" >/dev/null 2>&1; then echo 'Existing volume; restore cancelled.' >&2; exit 1; fi
done
docker compose create --no-build --pull never
for volume in hub-data caddy-data caddy-config; do
  docker run --rm -i --pull never --network none -v "${project}_${volume}:/data" --entrypoint tar "$hub_image" -C /data -xzf - < "$archive/$volume.tgz"
done
docker compose up -d --no-build --pull never --wait identity-db
docker compose exec -T identity-db pg_restore -U keycloak -d keycloak --clean --if-exists --no-owner --exit-on-error < "$archive/database.dump"
docker compose up -d --no-build --pull never --wait --wait-timeout 360
docker compose ps
printf 'RESTORE PASSED\n'
