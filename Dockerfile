FROM node:24-bookworm-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
# Native SQLite packages may need compilation when no prebuilt binary is available.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl libstdc++6 python3 make g++ \
    && npm ci --include=dev \
    && npm cache clean --force \
    && apt-get purge -y --auto-remove python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY . .
RUN npm run build \
    && rm -rf .next/cache \
    && mkdir -p /app/data/uploads \
    && chown -R node:node /app/data

ENV NODE_ENV=production
ENV PORT=3000
ENV APP_HOSTNAME=0.0.0.0
ENV DATA_DIR=/app/data
ENV DATABASE_URL=file:/app/data/autolux.db
ENV UPLOAD_DIR=/app/data/uploads

USER node
EXPOSE 3000
CMD ["node", "scripts/start.mjs"]
