# Command's static build behind Caddy, which also terminates TLS and forwards /api to the API.
# Build from the repository root: docker build -f deploy/web/Dockerfile .
FROM node:24-bookworm-slim AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile --filter '@trace/command...'

# Vite writes these into the bundle. All are public.
ARG MAPTILER_API_KEY
ARG VITE_JOIN_LINK_BASE
ARG VITE_SENTRY_DSN
ARG VITE_SENTRY_ENVIRONMENT
ARG VITE_SENTRY_RELEASE
ARG ANDROID_CERT_SHA256
ARG SENTRY_ORG
ARG SENTRY_PROJECT
# The Sentry token is a secret, so it is mounted for this step only and stays out of the image.
RUN --mount=type=secret,id=sentry_auth_token \
    SENTRY_AUTH_TOKEN="$(cat /run/secrets/sentry_auth_token 2>/dev/null || true)" \
    pnpm --filter @trace/command build \
    && find apps/command/dist -name '*.map' -delete

FROM caddy:2.10-alpine
COPY deploy/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/command/dist /srv
