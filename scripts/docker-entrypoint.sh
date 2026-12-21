#!/bin/sh
set -e

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

mkdir -p /app/public/uploads/projects /app/public/data

echo "[ILKAY.DEV] Applying Prisma schema to database..."
node /opt/prisma-cli/node_modules/prisma/build/index.js db push --skip-generate --schema=/app/prisma/schema.prisma

echo "[ILKAY.DEV] Running idempotent seed check (--if-empty)..."
node prisma/seed.mjs --if-empty

echo "[ILKAY.DEV] Starting Next.js standalone server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec node server.js
