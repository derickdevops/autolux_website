FROM node:24-bookworm

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data

ENV NODE_ENV=production
ENV PORT=3000
ENV APP_HOSTNAME=0.0.0.0
ENV DATA_DIR=/app/data
ENV DATABASE_URL=file:/app/data/autolux.db
ENV UPLOAD_DIR=/app/data/uploads

USER node
EXPOSE 3000
CMD ["node", "scripts/start.mjs"]
