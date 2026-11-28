#!/bin/sh
set -e

# Ensure persistent storage directories exist
mkdir -p /app/.pglite
mkdir -p /app/.whisper-cache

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
