# mei-no-azul — imagem de produção.
# Base Node 24.22.3 (A32, 09/12/2026): o Node 20 atingiu EOL em 30/04/2026 e
# não recebe o patch de segurança de dez/2026 — a base anterior (node:20)
# foi trocada por node:24.22.3-trixie-slim, mesma versão do engines do
# package.json e do setup-node do CI.
# Multi-stage: build (com devDeps + ferramentas de build p/ o módulo nativo
# better-sqlite3) -> runtime (só prod, usuário não-root, sem build tools).
# Base Debian 13 (trixie): o bookworm acumulou CVEs HIGH/CRITICAL sem
# correção (ex.: zlib CVE-2023-45853, will_not_fix) — ver THREAT-MODEL §6.
# A imagem final NÃO leva npm/corepack: a árvore do npm embutida na imagem
# base carrega CVEs HIGH/CRITICAL (tar, cross-spawn, brace-expansion...) e
# o runtime só precisa do node. Pacotes do SO são atualizados no build.
# Nenhum segredo na imagem: credenciais só por variável de ambiente.

FROM node:24.22.3-trixie-slim@sha256:4d00acb4bcc42c454c4eb801526f7ad7f772ea3bd4fd168c5cc2e384abcbb9d4 AS build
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

FROM node:24.22.3-trixie-slim@sha256:4d00acb4bcc42c454c4eb801526f7ad7f772ea3bd4fd168c5cc2e384abcbb9d4 AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Atualiza os pacotes do SO (corrige as CVEs com fix disponível) e remove
# o npm/corepack embutido na imagem base (árvore com CVEs HIGH/CRITICAL
# que o runtime não usa — o app roda só com `node dist/index.js`).
RUN apt-get update && apt-get upgrade -y \
  && rm -rf /var/lib/apt/lists/* \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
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
