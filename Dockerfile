# mei-no-azul — imagem de produção.
# Multi-stage: build (com devDeps + ferramentas de build p/ o módulo nativo
# better-sqlite3) -> runtime (só prod, usuário não-root, sem build tools).
# Nenhum segredo na imagem: credenciais só por variável de ambiente.

FROM node:20-bookworm-slim AS build
WORKDIR /app
# Ferramentas de build: só no estágio de build, para compilar o
# better-sqlite3 caso não haja prebuild para a plataforma.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json eslint.config.js vitest.config.ts ./
COPY src ./src
RUN npm run build
COPY web/package.json web/package-lock.json ./web/
RUN npm --prefix web ci
COPY web ./web
RUN npm --prefix web run build
RUN npm prune --omit=dev

FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/web/dist ./web/dist
COPY migrations ./migrations
RUN mkdir -p /app/data && chown -R node:node /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/index.js"]
