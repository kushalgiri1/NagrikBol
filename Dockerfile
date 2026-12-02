# ── Stage 1: deps ──────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS deps

# Install build tools needed by better-sqlite3 (native addon)
RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends \
      python3 make g++ && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy manifests first so Docker can cache the install layer
COPY package.json package-lock.json ./

# Install ALL dependencies (including dev) so the build step works
RUN npm ci

# ── Stage 2: builder ───────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Bring in node_modules from deps stage (already compiled native addons)
COPY --from=deps /app/node_modules ./node_modules

# Copy source
COPY . .

# Build Next.js for production
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ── Stage 3: runner ────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Data directory inside the container – mount a volume here for persistence
ENV NAGRIKBOL_DATA_DIR=/app/.data

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy the standalone Next.js output + public + static
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# better-sqlite3 native addon lives in node_modules; copy the full modules tree
# that the standalone output already trimmed – but keep the native addon.
COPY --from=builder /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3
COPY --from=builder /app/node_modules/bindings ./node_modules/bindings
COPY --from=builder /app/node_modules/file-uri-to-path ./node_modules/file-uri-to-path

# Data directory (empty; a Docker volume is mounted here at runtime)
RUN mkdir -p /app/.data && chown -R nextjs:nodejs /app/.data

USER nextjs

EXPOSE 3000

# Bind to 0.0.0.0 so the container is reachable from the host
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
