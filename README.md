# AutoLux USA

The Dockerfile is intentionally omitted for the student exercise. Write it using the requirements in `docs/autolux-usa-dockerfile-exercise.pdf` before following the Docker deployment reference below.

**AutoLux USA | Premium Cars by Ysairen Wendy**. Drive Your Dream.

A US-focused vehicle marketplace with PostgreSQL-backed inventory, customer accounts, favorites, inquiries, test-drive requests, and a dealership management interface. USD prices use integer cents; mileage uses miles; dates display in American format. No purchases or card collection are implemented.

## Architecture

```text
Browser -> AutoLux Next.js container :3000 -> PostgreSQL container :5432
                    |                             |
            autolux-uploads               autolux-postgres-data
                    +---- autolux-network --------+
```

Two long-running containers, one private user-defined bridge network, and two named volumes. Only application port 3000 is published. One-off tools containers apply migrations, install explicitly requested sample data, and create an administrator.

- Image: the packaged application used to create containers.
- Container: a running instance of an image; its writable layer is disposable.
- Network: private container-to-container connectivity using container names.
- Volume: data storage independent of a container's lifetime, not a backup.
- Dockerfile: instructions used to build the application image.

## Features

- Search database inventory by make, model, price, year, mileage, transmission, fuel, body, condition, state, city, color, and availability. Filters use shareable URLs, pagination, and sorting.
- Dynamic detail pages, photographs, related vehicles, comparison of three cars, and database-persisted favorites for signed-in customers.
- Requests are stored, not falsely described as approved appointments or delivered email. Dates are requested in the vehicle location's local time. Staff confirm the actual appointment.
- Customer registration, profile, request history, HttpOnly sessions, password hashing, server-side role checks, origin validation, and database-backed rate limiting.
- Administrator inventory CRUD with non-destructive archive, photo uploads, request statuses/internal inquiry notes, account enable/disable, dealership settings, owner portrait, testimonials, and actual sales records.
- Statistics use stored records. Marking a vehicle sold is not the same as recording a sale. Sample inventory is clearly labeled; testimonials default to hidden. No fake revenue or customer transactions are seeded.

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS, Motion, Lucide, React Hook Form, Zod, PostgreSQL, Prisma, and sharp. See the lock file for exact JavaScript dependency versions. Node 24 LTS and PostgreSQL 16 are selected image release lines; production operators should resolve reviewed image digests and scan images when deploying.

## Local development

Install Node 24 and supply an actual PostgreSQL connection. A local PostgreSQL installation may be used for development; deployment uses the separate database container below.

```bash
npm ci
cp .env.example .env
```

Edit `.env`: use your development `DATABASE_URL`, `APP_ORIGIN=http://localhost:3004`, and `UPLOAD_DIR=./uploads`. Do not commit this file.

```bash
npm run db:migrate
ALLOW_DEMO_SEED=true npm run db:seed
npm run dev
```

Open http://localhost:3004. PowerShell environment syntax is `$env:ALLOW_DEMO_SEED='true'` followed by `npm.cmd run db:seed`. This variable is needed only for explicit seeding.

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run build` generates Prisma Client and the standalone server, then copies static/public assets. To preview production locally, supply the database, origin, and upload environment variables before `npm start`. Local port 3004 avoids other student projects; the production container uses port 3000.

## Docker deployment, step by step

Commands below are for Bash on Ubuntu or another Docker host. Run from this project directory. Docker must already be running. Never install a database inside the application container.

### 1. Build the two image targets

```bash
docker build -t autolux-usa:v1 .
docker build --target tools -t autolux-usa-tools:v1 .
docker images
```

The multi-stage Dockerfile installs locked dependencies, builds Next.js with standalone output, and runs a smaller production image as the non-root `node` user. The `tools` target retains migration/administrator utilities; it is not the web server. No secrets are passed at build time.

### 2. Create private networking and durable storage

```bash
docker network create autolux-network
docker volume create autolux-postgres-data
docker volume create autolux-uploads
docker network ls
docker volume ls
```

### 3. Generate deployment credentials

Use the exact origin you will open in the browser, without a trailing slash:

```bash
APP_ORIGIN=http://EC2_PUBLIC_IP:3000 node scripts/configure-env.mjs
```

Replace `EC2_PUBLIC_IP`; for local Docker use `http://localhost:3000`. This explicitly creates `.env.postgres`, `.env.migrate`, and `.env.app` with independent, random database passwords. Files are created only if absent, with Linux mode 0600. If Node is not installed on the deployment host, use the tools image instead:

```bash
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" -w /work \
  -e APP_ORIGIN=http://EC2_PUBLIC_IP:3000 autolux-usa-tools:v1 node /app/scripts/configure-env.mjs
```

Keep the files private and backed up securely. Do not rerun credential generation over an existing deployment. Database passwords persist with the initialized volume; changing an environment file alone does not change database credentials.

### 4. Start PostgreSQL

```bash
docker run -d --name autolux-postgres \
  --network autolux-network \
  --env-file .env.postgres \
  -v autolux-postgres-data:/var/lib/postgresql/data \
  --restart unless-stopped \
  --health-cmd='pg_isready -U postgres -d autolux' \
  --health-interval=5s --health-timeout=5s --health-retries=12 \
  postgres:16-alpine
```

There is intentionally no database `-p` mapping. Wait until healthy, checking for up to one minute:

```bash
for i in $(seq 1 12); do
  test "$(docker inspect --format '{{.State.Health.Status}}' autolux-postgres)" = healthy && break
  sleep 5
done
test "$(docker inspect --format '{{.State.Health.Status}}' autolux-postgres)" = healthy
```

If that final check fails, stop and inspect `docker logs autolux-postgres` before proceeding.

### 5. Apply migrations and grant runtime privileges

```bash
docker run --rm --network autolux-network --env-file .env.migrate \
  autolux-usa-tools:v1 npx prisma migrate deploy
docker run --rm --network autolux-network --env-file .env.migrate \
  autolux-usa-tools:v1 node scripts/configure-roles.mjs
```

The application uses a separate `autolux_app` login without superuser or schema-creation privileges. Migration credentials are not given to the application container. Repeat the role-grant step after future migrations introduce tables. Normal startup never resets the database or installs sample data.

Optional sample inventory, installed idempotently without overwriting edited listings:

```bash
docker run --rm --network autolux-network --env-file .env.app \
  -e ALLOW_DEMO_SEED=true autolux-usa-tools:v1 npm run db:seed
```

### 6. Create the first administrator explicitly

Create a private `.env.admin` with your own values:

```text
ADMIN_EMAIL=YOUR_REAL_EMAIL
ADMIN_PASSWORD=YOUR_UNIQUE_PASSWORD_AT_LEAST_12_CHARACTERS
ADMIN_NAME=Ysairen Wendy
```

```bash
chmod 600 .env.admin
docker run --rm --network autolux-network \
  --env-file .env.app --env-file .env.admin \
  autolux-usa-tools:v1 npm run admin:create
```

There is no default administrator password. Existing accounts are not silently promoted or overwritten. Keep administrator credentials out of the long-running web container.

### 7. Start the application

```bash
docker run -d --name autolux-usa \
  --network autolux-network --env-file .env.app \
  -v autolux-uploads:/app/uploads \
  -p 3000:3000 --restart unless-stopped \
  autolux-usa:v1
docker ps
docker logs autolux-usa
curl http://localhost:3000/api/health
curl http://localhost:3000/api/ready
docker inspect --format '{{.State.Health.Status}}' autolux-usa
```

Open `http://EC2_PUBLIC_IP:3000` (or localhost for local Docker). `/api/health` checks process liveness; `/api/ready` checks database/schema connectivity. Startup refuses to run the server when required tables are unavailable. Docker's restart policy restarts exited processes, not a container merely marked unhealthy.

Visit `/sign-in`, then `/admin` using the administrator you created. Public registration can create only customer accounts.

### 8. Basic lifecycle

```bash
docker logs --tail 100 autolux-usa
docker stop autolux-usa
docker start autolux-usa
docker ps -a
```

To intentionally recreate the application (brief downtime), stop it before removing it:

```bash
docker stop autolux-usa
docker rm autolux-usa
```

Run the application command from step 7 again, reusing the upload volume and environment. Changing environment settings requires recreation, not just `docker start`. Never remove named volumes as routine cleanup.

## Docker Hub

Replace `YOUR_DOCKERHUB_USERNAME` with your actual username, for both application and one-off tools:

```bash
docker login
docker tag autolux-usa:v1 YOUR_DOCKERHUB_USERNAME/autolux-usa:v1
docker tag autolux-usa-tools:v1 YOUR_DOCKERHUB_USERNAME/autolux-usa-tools:v1
docker push YOUR_DOCKERHUB_USERNAME/autolux-usa:v1
docker push YOUR_DOCKERHUB_USERNAME/autolux-usa-tools:v1
```

On another machine:

```bash
docker pull YOUR_DOCKERHUB_USERNAME/autolux-usa:v1
docker pull YOUR_DOCKERHUB_USERNAME/autolux-usa-tools:v1
docker tag YOUR_DOCKERHUB_USERNAME/autolux-usa:v1 autolux-usa:v1
docker tag YOUR_DOCKERHUB_USERNAME/autolux-usa-tools:v1 autolux-usa-tools:v1
```

Then follow deployment steps 2-7. Private repositories require login there too. Match image CPU architecture to EC2. For an ARM build machine targeting x86_64, build both targets with `--platform linux/amd64`.

## Ubuntu EC2

1. Launch a current supported Ubuntu x86_64 instance with an SSH key. For building this application, start with at least 4 GB RAM and 25 GB free storage; larger builds may need more. AWS resources incur charges.
2. Restrict SSH TCP 22 and training TCP 3000 to your own public IP. Do not open 5432. Confirm that the instance has a reachable public IP and appropriate VPC routing.
3. On a clean Ubuntu host, install its packaged Docker engine (do not mix installations):

```bash
sudo apt update
sudo apt install -y docker.io
sudo systemctl enable --now docker
```

4. Use `sudo docker` for each Docker command if your account cannot access the daemon. Docker-group access is effectively administrative; do not grant it casually.
5. Pull both images, generate private environment files, and follow steps 2-7. Build locally instead if source and sufficient resources are available.
6. Test local health endpoints before trying `http://EC2_PUBLIC_IP:3000` from your laptop. A laptop's localhost is not EC2.
7. For public production, assign a domain you control, use a maintained HTTPS reverse proxy such as Caddy, and set `APP_ORIGIN=https://YOUR_DOMAIN`. The example `docs/Caddyfile` limits uploads and forwards to localhost:3000. Install Caddy using its official instructions and replace the domain before use.
8. Recreate the app with `-p 127.0.0.1:3000:3000` behind a host-installed proxy. Allow public ports 80/443 at the proxy, remove the public 3000 rule, and retain restricted SSH. Secure cookies are enabled when `APP_ORIGIN` is HTTPS.

HTTP training deployments must not collect real customer personal data. HTTPS, backups, monitoring, legal/privacy review, verified vehicle data, image rights, anti-abuse controls, and a security review are required before genuine public business use.

## Persistence exercise

1. Log in as administrator, add a uniquely named test vehicle, and upload at least two photos.
2. Confirm the public listing and photos, then note its ID and URL.
3. Stop and intentionally remove both containers; do not remove their volumes:

```bash
docker stop autolux-usa autolux-postgres
docker rm autolux-usa autolux-postgres
```

4. Repeat steps 4 and 7 using the same `autolux-postgres-data` and `autolux-uploads` volumes and unchanged credentials. Check database health before starting the app. There is no need to reset migrations or reseed.
5. Sign in again. Confirm the test listing, uploaded images, favorite, and request records still exist. Session records also persist until expiry.

## Backup and restore

Volumes survive containers but cannot protect against host loss. Keep encrypted off-host backups and test recovery. Restrict the backup directory and use a maintenance window or storage snapshot strategy for a consistent database/uploads pair.

```bash
mkdir -p backups
chmod 700 backups
docker exec autolux-postgres pg_dump -U postgres -d autolux -Fc > backups/autolux.dump
docker run --rm -v autolux-uploads:/data:ro -v "$PWD/backups:/backup" \
  alpine:3.23 tar -czf /backup/uploads.tar.gz -C /data .
```

Restore to a **new empty recovery database and new uploads volume** first. Do not run restore against live customer data or delete existing volumes. With a fresh recovery PostgreSQL container configured like step 4 under the name `autolux-postgres-recovery`:

```bash
docker exec -i autolux-postgres-recovery pg_restore -U postgres -d autolux --no-owner < backups/autolux.dump
docker volume create autolux-uploads-recovery
docker run --rm -v autolux-uploads-recovery:/data -v "$PWD/backups:/backup:ro" \
  alpine:3.23 tar -xzf /backup/uploads.tar.gz -C /data
```

Configure the recovery app connection to the recovery database, run `configure-roles.mjs` with the recovery administrator environment to recreate the runtime role (roles are not included by pg_dump), and use the recovered upload volume. Check file ownership for UID 1000 before starting the non-root app. Verify record counts and photos before any controlled production switchover.

## Troubleshooting

- **Database connection refused:** check database health, `autolux-network`, and container hostname in DATABASE_URL. Localhost inside the app is not PostgreSQL.
- **Startup refuses schema:** run `prisma migrate deploy` using the tools image; do not reset production data.
- **403 origin:** APP_ORIGIN must equal the browser's scheme, host, and port exactly. No trailing slash. Recreate the container after changes.
- **Login fails on HTTP with HTTPS origin configured:** use the correct origin; secure cookies are not sent over ordinary HTTP.
- **Uploads fail:** verify the named volume mount at `/app/uploads`, UID 1000 write access, a JPEG/PNG/WebP file under 10 MB, and proxy size limits. Files are decoded and re-encoded as JPEG, not trusted by extension.
- **429:** database-backed login/form limits apply for ten minutes. Global limits intentionally bound a single training instance; production should use per-client limits at a trusted reverse proxy too.
- **No sample inventory:** seed only with explicit ALLOW_DEMO_SEED=true. The server never falls back to browser-memory inventory.
- **Container unhealthy:** read logs and `/api/ready`. Check memory/disk before restarting the database.
- **Email not received:** no notification provider is configured. Requests are persisted and shown to admins, not sent by email.
- **Archive:** public listing disappears, but historical inquiries/bookings and media remain. Arrange a business-approved retention/deletion policy before public use.

## API and verification

See `docs/openapi.json` for endpoint contracts. Admin endpoints require an ADMIN session. Mutation requests require a matching Origin header, including scripts or API clients. Do not expose privileged documentation with working admin credentials.

Verification status is recorded in `docs/VERIFICATION.md`. Never infer successful Docker startup, image publication, EC2 deployment, or volume testing merely from these example commands.

Technical references: https://nextjs.org/docs/app/api-reference/config/next-config-js/output and https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production . Image provenance is in `docs/IMAGES.md`.
