# Migration

## Existing VM

Do not run setup over an existing installation. Preserve its project name, volume names, endpoints and secrets. Export a coordinated backup before changing configuration. Legacy `secrets/` files need mapping into `state/`; copying images alone does not migrate accounts.

## Another VM

Save notebooks and stop their sessions. On the source:

```bash
bash scripts/backup.sh
```

Transfer the resulting backup directory privately. Use the same Git commit in a fresh checkout at the destination:

```bash
bash scripts/restore.sh /path/to/backup
```

Keep the hostname and project name; repoint DNS to the new VM. The backup includes configuration, credentials, database and hub/Caddy volumes. It is private.

## Offline

Preload the exact image references before disconnecting. Cold image transfer needs a separate target check. Then:

```bash
bash scripts/setup.sh --offline
```

For a restored installation:

```bash
bash scripts/restore.sh /path/to/backup --offline
```

## Stop

Use `docker compose stop`. Removing volumes deletes persistent data.
