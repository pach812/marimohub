# Studio reports

The default stays on Python 3.15. Use Python 3.14 for Studio HTML reports.

## Enable

Add `compose.studio.yaml` last in `COMPOSE_FILE` in `.env`. Keep any site overlays.

```dotenv
COMPOSE_FILE=compose.yaml:compose.studio.yaml
```

With a local CogStack overlay, use `COMPOSE_FILE=compose.yaml:compose.cogstack.yaml:compose.studio.yaml`.

```bash
docker compose config --quiet
docker compose --profile images pull studio-image
```

For offline installs, load the matching archive with `docker load -i sandbox-py314-amd64-v1.tar` instead of pulling.

Save and stop sessions before recreating the Hub.

```bash
docker compose up -d --no-deps --pull never --wait hub
docker compose exec -T hub printenv MARIMOHUB_COMPUTE_IMAGE
```

## Test

1. Create a private test project. Choose **New Notebook → Import notebooks**.
2. Select the `client-report` folder from the release or `examples/client-report` from the repository. Include `studio/` and choose **Base image → sandbox-py314-amd64-v1**.
3. Open the notebook. Check the preview, stop the session and choose **Open → Run as app**. Expect 98.0%, 1,225 of 1,250 processed and 25 pending.
4. For existing notebooks use **Change base image**. Check Python and dependency compatibility first. Choose **Add view → HTML document** and save the view as `dashboard`. Use local CSS and scripts for offline clients.

Studio is preinstalled. The example targets Studio 0.4.2 and marimo 0.25.2. Retest on rebuild. Extra dependencies may require network access.

## Share

Use a separate project containing only approved reports. Grant **App user** to the client there. Verify access with a test account at `/apps`. Use **Share notebook → App links** for a stable link. Check every displayed value and download. Keep secrets outside the workspace.

## Build on a connected machine

```bash
docker build --platform linux/amd64 --build-arg PYTHON_VERSION=3.14 \
  --build-arg REQUIREMENTS=requirements-studio.in \
  -f docker/Dockerfile.sandbox -t pach812/apps:sandbox-py314-amd64-v1 .
docker save -o sandbox-py314-amd64-v1.tar pach812/apps:sandbox-py314-amd64-v1
```

After publishing a rebuild, update both Studio digests in `compose.studio.yaml`. Keep the first image aligned with `compose.yaml`.
