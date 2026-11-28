# Multi-stage production Dockerfile for Quote Voice Billing
# Based on node:20-slim (glibc support required for onnxruntime-node & PGlite)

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

# 2. Build the Next.js application
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Set dummy API key during build so Next.js static page generation succeeds cleanly
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV GEMINI_API_KEY=build_placeholder
RUN pnpm build

# 3. Production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1
ENV PGLITE_DIR=/app/.pglite

# Copy built application and required production assets
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY docker-entrypoint.sh /app/docker-entrypoint.sh

# Ensure script is executable and create persistence volume mount points
RUN chmod +x /app/docker-entrypoint.sh \
  && mkdir -p /app/.pglite /app/.whisper-cache

EXPOSE 3000

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["pnpm", "start"]
