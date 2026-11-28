#!/bin/sh
set -e

# Ensure persistent database storage directory exists
mkdir -p /app/.pglite

# Run database migrations and seeding on first launch
if [ -z "$DATABASE_URL" ]; then
  echo "[Quote] Checking local PGlite database at ${PGLITE_DIR:-/app/.pglite}..."
  pnpm db:migrate || true
  pnpm db:seed || true
else
  echo "[Quote] Connecting to PostgreSQL at $DATABASE_URL..."
  pnpm db:migrate || true
fi

echo "[Quote] Application ready. Starting server on port ${PORT:-3000}..."
exec "$@"
