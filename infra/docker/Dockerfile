# syntax=docker/dockerfile:1.7
# One build, two images:
#   --target app    → API + worker (APP_MODE=api|worker) + SSR renderer + Prisma migrations
#   --target nginx  → Nginx with the admin SPA and security config
# Images contain code only: no data, no secrets (technical/04 §4.4).

ARG NODE_IMAGE=node:22.18.0-bookworm-slim
ARG NGINX_IMAGE=nginx:1.28.0-alpine

FROM ${NODE_IMAGE} AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/* \
 && corepack enable && corepack prepare pnpm@10.34.9 --activate
WORKDIR /src
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web-public/package.json apps/web-public/
COPY apps/web-admin/package.json apps/web-admin/
COPY packages/shared/package.json packages/shared/
COPY packages/forms/package.json packages/forms/
COPY packages/ui/package.json packages/ui/
COPY packages/blocks/package.json packages/blocks/
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_KEYCLOAK_ISSUER=https://aube-dz.com/auth/realms/aube-dz
ENV VITE_KEYCLOAK_ISSUER=${VITE_KEYCLOAK_ISSUER}
RUN pnpm --filter @aube/shared build \
 && pnpm --filter @aube/forms build \
 && pnpm fonts \
 && pnpm --filter @aube/web-public build \
 && pnpm --filter @aube/web-admin build \
 && pnpm --filter @aube/api exec prisma generate \
 && pnpm --filter @aube/api build \
 && pnpm --filter @aube/api deploy --prod --legacy /out/api \
 && cd /out/api && npx --yes prisma@6.19.3 generate --schema prisma/schema.prisma

# ---------------------------------------------------------------- API + worker
FROM ${NODE_IMAGE} AS app
ENV NODE_ENV=production TZ=UTC REPO_ROOT=/app \
    RENDERER_DIR=/app/renderer PUBLIC_SITE_DIR=/srv/public_site \
    PRIVACY_LEDGER_PATH=/var/lib/aube/privacy-ledger/ledger.jsonl
RUN apt-get update && apt-get install -y --no-install-recommends tini ca-certificates openssl && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /srv/public_site /var/lib/aube/privacy-ledger && chown -R node:node /srv/public_site /var/lib/aube
WORKDIR /app/api
COPY --from=build --chown=node:node /out/api ./
COPY --from=build --chown=node:node /src/apps/web-public/dist /app/renderer
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/api/v1/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(process.env.APP_MODE==='worker'?0:1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/main.js"]

# ---------------------------------------------------------------- Keycloak (theme + trusted-browser extension, D-70)
FROM maven:3.9.9-eclipse-temurin-21 AS kc-ext
WORKDIR /ext
COPY infra/keycloak/extensions/trusted-device/ ./
RUN mvn -q -B package

FROM quay.io/keycloak/keycloak:26.8.2-4 AS keycloak
COPY --from=kc-ext /ext/target/aube-trusted-device.jar /opt/keycloak/providers/
COPY infra/keycloak/themes/aube /opt/keycloak/themes/aube
ENV KC_DB=postgres KC_HEALTH_ENABLED=true KC_HTTP_RELATIVE_PATH=/auth
RUN /opt/keycloak/bin/kc.sh build

# ---------------------------------------------------------------- Nginx (edge)
FROM ${NGINX_IMAGE} AS nginx
RUN rm -f /etc/nginx/conf.d/default.conf
COPY infra/nginx/nginx.conf /etc/nginx/nginx.conf
COPY infra/nginx/conf.d/ /etc/nginx/conf.d/
COPY --from=build /src/apps/web-admin/dist /srv/admin
RUN mkdir -p /srv/public_site /var/cache/nginx /var/run/nginx && chown -R nginx:nginx /var/cache/nginx /var/run/nginx
USER nginx
EXPOSE 8080 8443
