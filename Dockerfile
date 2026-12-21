# syntax=docker/dockerfile:1

# ==========================================
# ILKAY.DEV — ARM64 / AMD64 Multi-Stage Dockerfile
# Target: Raspberry Pi 5 + Dokploy + PostgreSQL
# ==========================================

FROM node:22-bookworm-slim AS deps
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma

RUN npm ci
# Switch active Prisma schema to PostgreSQL for production image
RUN cp prisma/schema.postgresql.prisma prisma/schema.prisma && npx prisma generate

# Isolated Prisma CLI bundle with 100% of transitive deps (effect, @prisma/config, engines)
FROM node:22-bookworm-slim AS prisma-cli
WORKDIR /opt/prisma-cli

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN npm init -y > /dev/null && npm install --no-audit --no-fund prisma@6.19.3

FROM node:22-bookworm-slim AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Ensure PostgreSQL schema remains active during Next.js build
RUN cp prisma/schema.postgresql.prisma prisma/schema.prisma

ENV DOCKER_BUILD=1
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV ADMIN_GITHUB_LOGIN="ilkay-alti"
ENV NEXT_PUBLIC_SITE_URL="https://ilkayaltinisik.com"

RUN npm run build:raw

FROM node:22-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates wget \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=builder /app/prisma/seed.mjs ./prisma/seed.mjs
COPY --from=builder /app/scripts/docker-entrypoint.sh ./scripts/docker-entrypoint.sh

# Runtime Prisma Client (generated for PostgreSQL + ARM64)
COPY --from=deps /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=deps /app/node_modules/@prisma/client ./node_modules/@prisma/client

# Isolated complete Prisma CLI (for boot-time db push)
COPY --from=prisma-cli /opt/prisma-cli /opt/prisma-cli

RUN chmod +x /app/scripts/docker-entrypoint.sh \
  && mkdir -p /app/public/uploads/projects /app/public/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/api/health || exit 1

ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
