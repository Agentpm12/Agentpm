# --- builder: install deps and compile TS ---------------------------------
FROM node:20-bookworm-slim AS builder
WORKDIR /app

# Build tools for better-sqlite3 native binding and onnxruntime-node
# (pulled in transitively by @xenova/transformers).
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.0.0 --activate

COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json   packages/shared/
COPY packages/server/package.json   packages/server/
COPY packages/cli/package.json      packages/cli/
COPY packages/web/package.json      packages/web/

RUN pnpm install --frozen-lockfile=false --filter "./packages/shared..." --filter "./packages/server..."

COPY packages/shared ./packages/shared
COPY packages/server ./packages/server
RUN pnpm --filter @skillpack/shared build \
 && pnpm --filter @skillpack/server build

# --- runtime: minimal, no build tools -------------------------------------
FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3030 \
    SKILLPACK_DATA_DIR=/data

RUN corepack enable && corepack prepare pnpm@9.0.0 --activate \
 && groupadd --system --gid 1001 skillpack \
 && useradd  --system --uid 1001 --gid 1001 --home /app skillpack \
 && mkdir -p /data && chown -R skillpack:skillpack /data /app

COPY --from=builder /app/node_modules                       ./node_modules
COPY --from=builder /app/packages/shared/dist               ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json       ./packages/shared/package.json
COPY --from=builder /app/packages/server/dist               ./packages/server/dist
COPY --from=builder /app/packages/server/package.json       ./packages/server/package.json
COPY --from=builder /app/packages/server/node_modules       ./packages/server/node_modules
COPY --from=builder /app/package.json                       ./package.json
COPY --from=builder /app/pnpm-workspace.yaml                ./pnpm-workspace.yaml
COPY seeds                                                  ./seeds
COPY scripts                                                ./scripts

USER skillpack
VOLUME ["/data"]
EXPOSE 3030
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3030)+'/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "packages/server/dist/bin.js"]
