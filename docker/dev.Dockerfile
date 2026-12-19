FROM node:24-slim
# procps provides "ps": nest start --watch needs it to stop the old process on reload.
RUN apt-get update \
  && apt-get install -y --no-install-recommends procps \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo
RUN mkdir -p node_modules apps/web/node_modules apps/api/node_modules packages/db/node_modules /pnpm/store \
  && chown -R node:node /repo /pnpm
USER node