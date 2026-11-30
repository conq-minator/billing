# Multi-stage lightweight production Dockerfile for Quote Voice Billing
# Based on node:22-slim (Node >= 22 + glibc support required for PGlite)

FROM node:22-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@10 --activate

# 1. Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# 2. Build the Next.js application
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV GEMINI_API_KEY=build_placeholder

# Ensure optional public dir exists so COPY succeeds even when empty
RUN mkdir -p /app/public && pnpm build

# 3. Minimal production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1
ENV PGLITE_DIR=/app/.pglite

# Default runtime configuration (overridden by .env / env_file / docker run -e)
ENV GEMINI_MODEL=gemini-3.5-flash-lite
ENV GEMINI_STT_MODEL=gemini-3.5-transcribe
ENV GEMINI_TTS_MODEL=gemini-3.8-flash-tts
ENV LLM_PROVIDER=gemini
ENV STT_PROVIDER=gemini
ENV TTS_PROVIDER=gemini
ENV GEMINI_PROXY_URL=https://billing.soumik-bhuniya16.workers.dev
ENV DEMO_MODE=true

# Copy runtime assets (includes tsx for entrypoint migrations & seeding)
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY docker-entrypoint.sh /app/docker-entrypoint.sh

# Normalize line endings in case built from Windows CRLF
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh \
  && chmod +x /app/docker-entrypoint.sh \
  && mkdir -p /app/.pglite

EXPOSE 3000

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["pnpm", "start"]
