# syntax=docker/dockerfile:1.7
#
# Timor Plaza — Dili Central (Next.js 16 standalone + Prisma 7)
#
# Targets:
#   runner    (default) the web app: a small image running `node server.js` as a non-root user
#   migrator  the same source with the full toolchain: `prisma migrate deploy`, the idempotent
#             seed, and `npx tsx scripts/create-admin.ts …` (used by docker-compose.yml)
#
# NEXT_PUBLIC_SITE_URL is inlined into the bundle at BUILD time (canonical URLs, sitemap, hreflang),
# so pass the public https:// address as a build argument; changing the domain means rebuilding.

ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-bookworm-slim AS base
# package-lock.json is written by npm 11; the npm that ships with older Node images resolves the
# TypeScript 7 optional packages differently and `npm ci` then reports a lockfile mismatch. Keep this
# in step with the npm used to update the lockfile (`npm -v`).
ARG NPM_VERSION=11.20.0
RUN npm install -g npm@${NPM_VERSION} && npm cache clean --force
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ── dependencies (cached until package*.json / the Prisma schema change) ─────
FROM base AS deps
# `postinstall` runs `prisma generate`, so the schema and config must be present.
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ── build ────────────────────────────────────────────────────────────────────
FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
# No database or secrets are needed to build: pages render per request.
RUN npm run build

# ── migrator: schema migrations, seed, admin creation ────────────────────────
FROM build AS migrator
ENV NODE_ENV=production
RUN chown -R node:node /app
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# ── runner: what actually serves traffic ─────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    STORAGE_LOCAL_DIR=/data/uploads
# Uploads (logos, posters, résumés) live on a mounted volume, owned by the unprivileged user.
RUN mkdir -p /data/uploads && chown -R node:node /data /app

COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000
# Liveness + database check (503 when the database is unreachable). No curl needed.
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
