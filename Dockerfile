# Multi-stage lightweight production Dockerfile for Quote Voice Billing
# Based on node:20-slim (glibc support required for PGlite)

FROM node:20-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@latest --activate

# 1. Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# 2. Build the Next.js application & prune heavy dev dependencies
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV GEMINI_API_KEY=build_placeholder

# Build Next.js and immediately delete compile cache (~335 MB saved)
RUN pnpm build && rm -rf .next/cache

# Prune test runners & linters (vitest, playwright, eslint, prettier: ~350 MB saved)
RUN pnpm prune --prod && pnpm store prune

# 3. Minimal production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1
ENV PGLITE_DIR=/app/.pglite

# Environment configuration (can be provided via .env or docker run -e)
ENV GEMINI_MODEL=gemini-3.5-flash-lite
ENV GEMINI_STT_MODEL=gemini-3.5-transcribe
ENV GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
ENV LLM_PROVIDER=gemini
ENV STT_PROVIDER=gemini
ENV TTS_PROVIDER=gemini
ENV DEMO_MODE=true

# Copy production runtime assets (pruned node_modules without devDependencies)
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY docker-entrypoint.sh /app/docker-entrypoint.sh

RUN chmod +x /app/docker-entrypoint.sh \
  && mkdir -p /app/.pglite

EXPOSE 3000

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["pnpm", "start"]
