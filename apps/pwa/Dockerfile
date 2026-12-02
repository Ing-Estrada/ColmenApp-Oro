# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS base
RUN corepack enable && apk add --no-cache libc6-compat
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/pwa/package.json ./apps/pwa/
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
# Se resuelven al compilar: Next.js incrusta las NEXT_PUBLIC_* en el código del
# navegador y escribe el destino del reenvío a la API en el manifiesto de rutas.
ARG NEXT_PUBLIC_API_URL=/api/v1
ARG NEXT_PUBLIC_APP_NAME="ColmenApp Oro"
ARG API_INTERNA_URL=http://api:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME
ENV API_INTERNA_URL=$API_INTERNA_URL
RUN pnpm --filter @colmenapp/shared build \
 && pnpm --filter @colmenapp/pwa build

FROM node:22-alpine AS runtime
RUN addgroup -g 1001 -S nodejs && adduser -u 1001 -S nextjs -G nodejs
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build --chown=nextjs:nodejs /app/apps/pwa/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/apps/pwa/.next/static ./apps/pwa/.next/static
COPY --from=build --chown=nextjs:nodejs /app/apps/pwa/public ./apps/pwa/public

USER nextjs
EXPOSE 3000
CMD ["node", "apps/pwa/server.js"]
