FROM node:24-slim
RUN corepack enable
WORKDIR /repo
RUN mkdir -p node_modules apps/web/node_modules apps/api/node_modules /pnpm/store \
  && chown -R node:node /repo /pnpm
USER node