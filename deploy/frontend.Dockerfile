# syntax=docker/dockerfile:1
# One recipe for our four apps (target `app`, APP is shell, core, performance or platform) and for the front door
# with the landing page's files inside (target `front`). Build context: Frontend/.

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=1
WORKDIR /repo
COPY package.json ./
RUN corepack enable && corepack install

# Every app's packages, in one layer all the images share.
FROM base AS packages
COPY pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY --parents apps/*/package.json packages/*/package.json ./
RUN --mount=type=cache,id=fusion-pnpm,target=/var/cache/pnpm \
    pnpm install --frozen-lockfile --store-dir /var/cache/pnpm \
      --filter "shell..." --filter "core..." --filter "performance..." --filter "platform..." --filter "site..."

FROM packages AS source
COPY . .

FROM source AS build
ARG APP
# Where the shell finds the other parts. Next writes these into the build, so they are the names inside the network.
ENV NEXT_STANDALONE=true \
    CORE_MFE_URL=http://core-app:3000 \
    PERFORMANCE_MFE_URL=http://performance-app:3000 \
    PLATFORM_MFE_URL=http://platform-app:3000 \
    GATEWAY_URL=http://gateway:8080 \
    CORE_GATEWAY_URL=http://gateway:8080
RUN pnpm --filter "$APP" build && mkdir -p "apps/$APP/public"

FROM node:22-bookworm-slim AS app
ARG APP
WORKDIR /repo
COPY --from=build --chown=node:node /repo/apps/$APP/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/$APP/.next/static ./apps/$APP/.next/static
COPY --from=build --chown=node:node /repo/apps/$APP/public ./apps/$APP/public
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 APP=$APP
EXPOSE 3000
USER node
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/', { redirect: 'manual' }).then(() => process.exit(0), () => process.exit(1))"]
CMD ["sh", "-c", "exec node apps/$APP/server.js"]

FROM source AS site
# The page's own address, for search engines and link previews, and Fusion's, for its sign-in links.
ARG SITE_URL
ARG APP_URL
ARG DEMO_EMAIL=
ENV NEXT_PUBLIC_SITE_URL=$SITE_URL NEXT_PUBLIC_APP_URL=$APP_URL NEXT_PUBLIC_DEMO_EMAIL=$DEMO_EMAIL
RUN pnpm --filter site build

# Caddy with the part that proves the domain through Route 53, needed for a certificate that covers every company.
FROM caddy:2.11.9-builder AS caddy
RUN xcaddy build v2.11.9 --with github.com/caddy-dns/route53@v1.6.3

FROM caddy:2.11.9 AS front
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY --from=site /repo/apps/site/out /srv/site
