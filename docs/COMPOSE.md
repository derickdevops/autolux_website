# AutoLux: Multiple Services With Build Contexts

There are two services, each built from its own single-stage Dockerfile:

| Service | Build context | Dockerfile | Purpose |
| --- | --- | --- | --- |
| autolux | Project root (`.`) | `Dockerfile` | Next.js application, SQLite and uploads |
| nginx | `./docker/nginx` | `docker/nginx/Dockerfile` | Public reverse proxy |

Browser traffic flows through host port 3000 to Nginx port 80, then to application port 3000 on the private Compose network. Only Nginx publishes a host port. The application retains the named volume `autolux-data` at `/app/data`. SQLite is a file-based database, not a third service. Do not run multiple application replicas against this learning database.

## Files

```text
Dockerfile
compose.yaml
.dockerignore
docker/
  nginx/
    Dockerfile
    default.conf
    .dockerignore
```

The application Dockerfile builds production assets, retains migration tools, and runs as the non-root `node` user. The Nginx Dockerfile copies the reverse proxy configuration into the official Nginx image. Each Dockerfile has only one FROM instruction.

## Smaller Application Image

The application uses `node:24-bookworm-slim` rather than the full Debian Node image. Native compilation tools are installed only for dependency installation and removed in the same layer. OpenSSL, CA certificates and the C++ runtime are retained. npm's download cache and Next.js's build cache are removed in their creation layers. Prisma, tsx and the other installed dependencies remain available because the single-stage deployment uses them for migrations, administrator setup and optional demo data.

Rebuild and compare the actual local sizes:

```bash
docker compose build --pull autolux
docker compose up -d
docker image ls autolux-usa
docker image ls autolux-nginx
```

No exact size reduction is guaranteed without building on the target architecture. A smaller image does not remove the Next.js build's RAM requirements. These optimizations do not touch the `autolux-data` volume. Old images and build caches can still occupy disk separately; do not delete volumes as image cleanup.

## Deploy On Ubuntu EC2

Use an instance with enough memory for the Next.js build. The previous code-137 failure must be resolved first; Compose does not reduce build memory requirements. A larger instance is preferable to relying on swap.

Check the Compose plugin:

```bash
docker compose version
```

If it is missing, use the official installation guide: https://docs.docker.com/compose/install/linux/

In the project root, create or update `.env` with your actual EC2 public IP:

```dotenv
APP_ORIGIN=http://EC2_PUBLIC_IP:3000
```

Build both images and start both services:

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs -f autolux nginx
```

Open `http://EC2_PUBLIC_IP:3000`. Allow inbound TCP 3000 only from your public IP during testing. Keep SSH restricted as well. If another container already publishes port 3000, stop it first without deleting its volume. Nginx waits for the application readiness check before starting. Its `/healthz` endpoint checks the proxy itself; `/api/ready` checks the application database through the proxy.

## Persistent Data

The application startup applies SQLite migrations and checks readiness. Normal startup does not install sample inventory or create a default administrator. The `node` user owns the data directory in the image. An existing volume must also have compatible ownership; do not delete records to fix a permission problem.

The explicit volume name `autolux-data` preserves data from the previous Compose configuration. If an older deployment used another volume, inspect and migrate its data deliberately before switching.

Restart or stop:

```bash
docker compose restart
docker compose down
```

Never add `-v` to `down` when keeping data. After rebuilding or recreating services, verify listings, accounts, requests and uploaded photos remain. Use HTTPS before collecting real customer information; the supplied proxy is HTTP-only for the training exercise.

The earlier PowerPoint and PDF remain the original single-container student exercise; this guide describes the newer two-service deployment.
