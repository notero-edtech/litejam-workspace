# syntax=docker/dockerfile:1.7
#
# Static build of the workspace, served by nginx.
#
# Two things make this image less ordinary than a Vite SPA usually is:
#
#   1. `@notero/litejam-api-client` is a private git dependency over SSH, so the
#      install step needs an agent forwarded in — hence the BuildKit `ssh` mount
#      and `DOCKER_BUILDKIT=1 docker build --ssh default`. The key is never a
#      layer, so it cannot leak into the pushed image.
#   2. Vite inlines `VITE_*` at build time. **This image is pinned to one
#      environment**: dev and prod are different builds, not the same image with
#      different env vars. Pass them as `--build-arg`; anything left unset falls
#      back to the committed `.env` (a public Keycloak client, no secrets).

# ---- build ------------------------------------------------------------------
FROM oven/bun:1.3-alpine AS build

# Neither is in the base image, and the install below is a git clone over SSH.
RUN apk add --no-cache git openssh-client

WORKDIR /app

# Pre-seeded so the clone never stops to ask whether github.com is trusted.
RUN mkdir -p -m 0700 /root/.ssh \
    && ssh-keyscan -t rsa,ecdsa,ed25519 github.com >> /root/.ssh/known_hosts 2>/dev/null

# Manifests alone first: this layer is only rebuilt when a dependency changes,
# not on every source edit.
COPY package.json bun.lock ./

# `postinstall` compiles the generated client's TypeScript — the package ships
# .ts sources and gitignores dist/, see the note in package.json. Its own
# `prepare` stays blocked (untrusted), which is deliberate.
RUN --mount=type=ssh bun install --frozen-lockfile

COPY . .

# Baked into the bundle, not read at runtime.
#
# VITE_BASE_API_URL is the API's own host in every deployed build. It was a
# `/api` path once, on the theory that the ingress would split it off and keep
# the browser same-origin; public traffic turned out to bypass that route
# entirely (see the note in .gitea/workflows/build-web.yaml), so the path only
# ever reached this nginx — and the chart's /api rule has since been removed.
# The dev server still uses the path — vite.config.ts proxies it — which is why
# `.env` and this default disagree.
#
# Defaulted rather than left empty on purpose: an unset build arg would fall
# back to `.env`'s `/api`, i.e. a bundle that talks to its own nginx and gets
# index.html back for every call. Vite prefers a real environment variable over
# the .env file, so this wins unless --build-arg overrides it.
ARG VITE_BASE_API_URL=https://litejam-api.lifenovelstudio.com
ARG VITE_KEYCLOAK_URL
ARG VITE_KEYCLOAK_REALM
ARG VITE_KEYCLOAK_CLIENT_ID

# `tsc -b && vite build`.
RUN bun run build

# ---- serve ------------------------------------------------------------------
# Unprivileged variant: runs as uid 101 and listens on 8080, so the pod needs no
# root and no NET_BIND_SERVICE.
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY --from=build /app/dist /usr/share/nginx/html

COPY <<'CONF' /etc/nginx/conf.d/default.conf
server {
    listen 8080;
    server_name _;
    root /usr/share/nginx/html;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/css application/javascript application/json image/svg+xml;

    # Every asset here carries a content hash in its name, so a stale copy is
    # impossible and the browser never needs to revalidate. Written as one
    # `add_header` rather than `expires 1y` plus a second directive, which emits
    # two competing Cache-Control headers.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # A single-page app: unknown paths are client-side routes, not 404s. The
    # document itself must never be cached — it is what names the current asset
    # hashes, so a cached one would keep pointing at the previous deploy.
    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache";
    }
}
CONF

EXPOSE 8080
