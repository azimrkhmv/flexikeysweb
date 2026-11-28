# FlexiKeys web — production image (Next.js standalone server). Build from apps/web:
#   docker build -t flexikeys-web --build-arg NEXT_PUBLIC_SITE_URL=https://flexikeys.org \
#     --build-arg NEXT_PUBLIC_API_MODE=live .
#   docker run -p 3000:3000 flexikeys-web
# NEXT_PUBLIC_API_MODE, FK_API_ORIGIN and FK_STORAGE_ORIGIN are fixed at BUILD time (Next bakes the rewrites and
# the security policy into the build); setting them on `docker run` has no effect. In production the reverse proxy (Caddy) routes
# /api/v1 to the API itself, so FK_API_ORIGIN only matters when the web server proxies (e.g. compose:
# --build-arg FK_API_ORIGIN=http://backend:8000).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Public build-time settings (inlined into the client bundle / static pages).
ARG NEXT_PUBLIC_SITE_URL=https://flexikeys.org
ARG NEXT_PUBLIC_API_MODE=mock
ARG FK_API_ORIGIN=http://localhost:8000
# The file storage the browser loads and uploads files from (e.g. https://files.flexikeys.org); empty = none.
ARG FK_STORAGE_ORIGIN=
# The team's help link behind the parent's Help button (B114); empty = no button.
ARG NEXT_PUBLIC_SUPPORT_URL=
# The build's memory cap, e.g. --max-old-space-size=2048 on the 4 GB production server (deploy/compose.prod.yml).
# Only this build stage sees it; the running website does not.
ARG NODE_OPTIONS=
ENV NODE_OPTIONS=$NODE_OPTIONS
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_API_MODE=$NEXT_PUBLIC_API_MODE FK_API_ORIGIN=$FK_API_ORIGIN \
    FK_STORAGE_ORIGIN=$FK_STORAGE_ORIGIN NEXT_PUBLIC_SUPPORT_URL=$NEXT_PUBLIC_SUPPORT_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/uz >/dev/null || exit 1
CMD ["node", "server.js"]
