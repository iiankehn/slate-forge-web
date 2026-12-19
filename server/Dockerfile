FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS build
RUN --mount=type=secret,id=ca --mount=type=bind,target=/source --mount=type=tmpfs,target=/tmp \
    set -eu; export npm_config_cache=/tmp/cache; \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    cp -r /source/. /tmp/project; cd /tmp/project; \
    npm ci --ignore-scripts --no-audit --no-fund; cd server; \
    npm ci --ignore-scripts --no-audit --no-fund; node build.mjs; \
    mkdir /forge; cp -r public editor-hashes.json runtime.cjs /forge/; chmod -R a+rX /forge
WORKDIR /forge
USER node
ENTRYPOINT ["node","runtime.cjs"]
CMD ["serve"]
