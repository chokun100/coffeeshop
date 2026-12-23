# syntax=docker/dockerfile:1
FROM oven/bun:1 AS base
WORKDIR /app

# Workspace manifests only — cached layer for installs
FROM base AS manifests
COPY package.json bun.lock bunfig.toml ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/db/package.json packages/db/package.json

FROM manifests AS deps
RUN bun install --frozen-lockfile

FROM manifests AS prod-deps
RUN bun install --frozen-lockfile --production

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_SERVER_URL=http://localhost:3000
ARG API_PROXY_TARGET=
ENV NEXT_PUBLIC_SERVER_URL=$NEXT_PUBLIC_SERVER_URL \
    API_PROXY_TARGET=$API_PROXY_TARGET
RUN bun --cwd apps/server run build \
 && bun --cwd apps/web run build \
 && bun build apps/web/next.config.ts --outdir /tmp/webcfg --target node --format esm

# ---------- Server (Hono on Bun) ----------
FROM oven/bun:1 AS server
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/server ./apps/server
COPY --from=prod-deps /app/packages ./packages
COPY --from=build /app/apps/server/dist ./apps/server/dist
WORKDIR /app/apps/server
EXPOSE 3000
CMD ["bun", "run", "dist/index.js"]

# ---------- Web (Next.js on Node) ----------
FROM node:22-slim AS web
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/web ./apps/web
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public
COPY --from=build /tmp/webcfg/next.config.js ./apps/web/next.config.js
WORKDIR /app/apps/web
EXPOSE 3001
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3001", "-H", "0.0.0.0"]
