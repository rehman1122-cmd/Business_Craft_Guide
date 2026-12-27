# ─────────────────────────────────────────────────────────────
# Business Craft Guide — Server Dockerfile
# Multi-stage build: builder installs prod deps, final image
# runs as a non-root user. No .env file is baked in.
# ─────────────────────────────────────────────────────────────

# Stage 1: install production dependencies
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# Stage 2: final runtime image
FROM node:20-alpine AS runner
WORKDIR /app

# Run as non-root for security
RUN addgroup -S bcg && adduser -S bcg -G bcg
USER bcg

# Copy only production files
COPY --from=deps --chown=bcg:bcg /app/node_modules ./node_modules
COPY --chown=bcg:bcg src/ ./src/
COPY --chown=bcg:bcg package.json ./

EXPOSE 5001

# Docker will mark the container unhealthy if /api/ready returns non-200
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:5001/api/ready || exit 1

ENV NODE_ENV=production

CMD ["node", "src/index.js"]
