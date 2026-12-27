# ─────────────────────────────────────────────────────────────
# Business Craft Guide — Client Dockerfile
# Multi-stage build: Vite production bundle served by unprivileged
# Nginx with SPA fallback routing and /api reverse proxy.
# ─────────────────────────────────────────────────────────────

# Stage 1: build static React bundle
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

ARG VITE_API_URL=/api
ARG VITE_SITE_URL=https://businesscraftguide.com
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SITE_URL=$VITE_SITE_URL
ENV SITE_URL=$VITE_SITE_URL

RUN npm run build

# Stage 2: non-root Nginx static host & reverse proxy
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
