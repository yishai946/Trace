# The API. Build from the repository root: docker build -f deploy/api/Dockerfile .
FROM node:24-bookworm-slim
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app

# Downloaded from the lockfile alone, so a change to the code reuses this layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile --filter '@trace/api...'

# After the install: tsx, which runs the API, is a development dependency.
ENV NODE_ENV=production
WORKDIR /app/apps/api
USER node
EXPOSE 3001
# node itself, not pnpm, so SIGTERM reaches the server's shutdown.
CMD ["node", "--import", "tsx", "--import", "./src/monitoring/instrument.ts", "src/server.ts"]
