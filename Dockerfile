# Multi-stage production Dockerfile for Sri Homoeo Care (TanStack Start + Nitro Node server)
FROM node:22-alpine AS builder

WORKDIR /app

# Copy workspace manifests first for deterministic layer caching
COPY package.json ./
COPY Sri/package.json ./Sri/package.json

RUN npm install --no-audit --no-fund

# Copy application source and shared Drizzle DB schema
COPY src ./src
COPY Sri ./Sri
COPY firebase-applet-config.json ./firebase-applet-config.json

ENV NODE_ENV=production
ENV NITRO_PRESET=node-server

RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

# Copy runtime output & minimal dependency tree for native/external modules (pg, firebase-admin)
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/Sri/package.json ./Sri/package.json
COPY --from=builder /app/Sri/.output ./Sri/.output
COPY --from=builder /app/firebase-applet-config.json ./firebase-applet-config.json

# Run as non-root user for container security hardening
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health?probe=live').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["npm", "run", "start"]
