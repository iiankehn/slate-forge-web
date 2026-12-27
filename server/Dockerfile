FROM node:24.24.0-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS build
RUN --mount=type=secret,id=ca --mount=type=bind,target=/source --mount=type=tmpfs,target=/tmp \
    set -eu; export npm_config_cache=/tmp/cache; \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    cp -r /source/. /tmp/project; cd /tmp/project; \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund; cd server; \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund; node build.mjs; \
    mkdir /forge; cp -r public editor-hashes.json runtime.cjs /forge/; chmod -R a+rX /forge
WORKDIR /forge
USER node
ENTRYPOINT ["node","runtime.cjs"]
CMD ["serve"]
