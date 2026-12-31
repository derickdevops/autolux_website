# AutoLux USA

Premium car marketplace owned by Ysairen Wendy. Next.js, React, TypeScript and Prisma with a local SQLite database.

Repository: https://github.com/derickdevops/autolux_website

## Student Docker Exercise

The original student handouts in `docs` describe a Docker-only exercise. The updated deployment now includes two single-stage Dockerfiles and Docker Compose build contexts: one Next.js application service and one Nginx reverse proxy service. SQLite stays inside the application service; no separate database container is required. See `docs/COMPOSE.md` for the current deployment instructions.

Use official Node.js 24 Debian, working directory `/app`, and the package lock. Install all dependencies, including the build and migration tools. The `build` package script generates Prisma Client, builds production assets, and prepares the standalone server. Set production mode after dependency installation and building.

Run the `start` package script in the foreground as a non-root user. It applies the supplied SQLite migrations, checks the schema, and starts the production server on `0.0.0.0:3000`. Keep the full application directory, dependencies, migration files, and generated standalone output in this single-stage image.

## Persistent Data

Mount one named volume, `autolux-data`, at `/app/data`. Give the application user write access. This directory holds `autolux.db` and uploaded photographs. Reuse the same volume when recreating the container. Keep the database and its journal files together; do not copy a live database as a backup without SQLite-aware backup handling.

Use `.env.example` as the configuration reference. Set `APP_ORIGIN` to the actual browser origin. The defaults use `DATABASE_URL=file:/app/data/autolux.db` and `UPLOAD_DIR=/app/data/uploads`. Keep secrets and local data outside the image and Git.

Normal startup does not create default administrator credentials or sample inventory. The `admin:create` package script requires explicitly supplied administrator credentials. The `db:seed` package script requires `ALLOW_DEMO_SEED=true` and installs demonstration inventory idempotently; leave that flag disabled during normal operation.

SQLite is intended for this single-instance learning deployment, not a shared database across multiple replicas. Existing PostgreSQL deployments need a separately planned data export/import; this update does not convert their data automatically.

## EC2 Training

Prepare an Ubuntu EC2 instance with Docker and the Compose plugin. Follow `docs/COMPOSE.md` to build both images from their contexts and run the application plus Nginx. Host port 3000 maps to Nginx port 80; the application port stays private. Restrict inbound SSH and TCP 3000 to your public IP during testing.

Visit `http://EC2_PUBLIC_IP:3000`. Inspect container status and logs. Check `/api/health` and `/api/ready`, then test customer accounts, favorites, inquiries, test drives, administrator listing changes, and image uploads. Recreate the container with the same volume and confirm that records and images remain. Use HTTPS before collecting real customer information.

## Verification

See `docs/VERIFICATION.md` for checks performed and remaining deployment checks.
