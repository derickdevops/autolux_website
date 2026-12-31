# AutoLux With Docker Compose

This uses one application container, the existing `autolux-usa:v1` image, and the named volume `autolux-data`. It does not add a database container or change the single-stage Dockerfile exercise.

## Before Starting

The image must already have built successfully. The previous build ending with code 137 did not produce a usable new image. Address memory pressure first: use a larger instance or adequate swap, then finish the image build. Compose does not reduce build memory requirements.

Keep your student-written Dockerfile. It must retain the application source, dependencies, migrations, and standalone output. Its non-root application user needs ownership of `/app/data` before the volume is first mounted. Existing volumes must also be writable by that user; do not delete a volume to fix permissions.

Check that the Compose plugin is available:

```bash
docker compose version
docker image inspect autolux-usa:v1
```

If Compose is unavailable, follow the official installation instructions: https://docs.docker.com/compose/install/linux/

## Deploy

Place `compose.yaml` in the project directory. Create or edit `.env` and set the exact browser origin, replacing the placeholder with your EC2 public IP:

```dotenv
APP_ORIGIN=http://EC2_PUBLIC_IP:3000
```

Validate and start:

```bash
docker compose config --quiet
docker compose up -d
docker compose ps
docker compose logs -f autolux
```

Open `http://EC2_PUBLIC_IP:3000`. During training, restrict inbound TCP 3000 and SSH to your public IP. Use HTTPS before collecting real customer information. If another container already publishes port 3000, stop that container first; retain its data volume.

The supplied startup script applies SQLite migrations and starts the production server. It does not create a default administrator or seed sample inventory.

## Stop Or Restart

```bash
docker compose restart
docker compose down
```

`down` removes the Compose container and network, but retains the named data volume. Never add `-v` when you want to keep records and uploaded photos. Starting again with the same volume preserves them.

If earlier deployment used another volume name, inspect its mounts before switching. The provided configuration reuses the exact volume name `autolux-data`; it does not import a different volume or an existing PostgreSQL database.
