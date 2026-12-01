# syntax=docker/dockerfile:1.7
# Imagen de la API. Construcción multietapa para que la imagen final no
# contenga la cadena de compilación ni las dependencias de desarrollo.

FROM node:22-alpine AS base
RUN corepack enable && apk add --no-cache libc6-compat
WORKDIR /app

# ── Dependencias ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile

# ── Compilación ──────────────────────────────────────────────────────────────
FROM deps AS build
COPY . .
RUN pnpm --filter @colmenapp/shared build \
 && pnpm --filter @colmenapp/api prisma:generate \
 && pnpm --filter @colmenapp/api build \
 && pnpm prune --prod

# ── Imagen final ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
RUN apk add --no-cache libc6-compat \
 && addgroup -g 1001 -S nodejs \
 && adduser -u 1001 -S nodejs -G nodejs
WORKDIR /app

ENV NODE_ENV=production

COPY --from=build --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nodejs:nodejs /app/packages/shared/dist ./packages/shared/dist
COPY --from=build --chown=nodejs:nodejs /app/packages/shared/package.json ./packages/shared/
COPY --from=build --chown=nodejs:nodejs /app/apps/api/dist ./dist
COPY --from=build --chown=nodejs:nodejs /app/apps/api/prisma ./prisma
COPY --from=build --chown=nodejs:nodejs /app/apps/api/package.json ./

USER nodejs
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:3001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
