# MEI no Azul — Saúde financeira e fiscal do MEI em um lugar só

> **A dor:** o MEI não vê a própria saúde financeira e fiscal num lugar só — DAS, dívidas, Simples, faturamento e caixa estão espalhados. São **11 milhões+ de MEIs** no Brasil; **3,62 milhões com dívida ativa somando R$ 12,57 bilhões** (análise de mercado, 07/12/2026). Hoje ele usa Portal do Simples, extrato do banco, planilha — ou nada. O MEI no Azul existe para ele **enxergar o rombo antes dele virar exclusão do Simples ou dívida ativa**.

## Captura de tela

![Captura de tela da interface do projeto](tests/visual/baseline.png)

## O que é

Painel de saúde do MEI com semáforo por área, alertas e evolução mês a mês:

- **Painel de saúde** — nota geral de 0 a 100 com medidor animado e semáforo por área: **DAS** (em dia/atrasado), **dívidas**, **faturamento vs. teto do Simples** (R$ 81 mil/ano) e **caixa do mês**.
- **Alertas** — DAS vencendo (dia 20), teto do Simples se aproximando (80% / 95% / estourado), caixa negativo, dívida crescendo ou vencida.
- **Lançamentos** — receitas e despesas à mão ou **importação de CSV** (do banco ou do extrato), com linhas inválidas reportadas sem quebrar o resto.
- **DAS do ano** — gera as 12 guias do ano com o valor do seu perfil e vencimento no dia 20 do mês seguinte; marque cada uma como paga.
- **Dívidas** — registre dívidas e parcelamentos e acompanhe o total em aberto.
- **Evolução mês a mês** — gráfico de receitas vs. despesas, faturamento acumulado e a linha do teto.
- **Checklist de regularização** — o passo a passo para deixar o MEI regular (DASN-SIMEI, e-CAC, parcelamento, relatório mensal…).

## Honestidade sobre o que o app NÃO faz

O MEI no Azul trabalha com os dados que **você informa ou importa**. Ele **não consulta os portais do governo** — o Portal do Simples Nacional e o e-CAC exigem login gov.br e não oferecem API pública para isso. O valor do app é ver tudo junto, com alertas, antes do problema virar exclusão ou dívida ativa. **Confira sempre os valores e vencimentos no Portal do Simples Nacional e, em caso de dúvida, fale com o seu contador.** O app complementa o [das-mei](https://github.com/ManoelVictorD/das-mei) (que cobre só o DAS) — aqui é a saúde completa.

Valores fiscais usados (2026, com fonte no código — `src/constants.ts`):
- DAS 2026: **R$ 82,05** (comércio/indústria) · **R$ 86,05** (serviços) · **R$ 87,05** (comércio e serviços) — INSS 5% do salário mínimo de R$ 1.621,00 + ICMS R$ 1,00 / ISS R$ 5,00. Fonte: Receita Federal — Simples Nacional.
- Teto do Simples Nacional para MEI: **R$ 81.000,00/ano** (LC 123/2006, art. 18-A).
- Vencimento do DAS: **dia 20** do mês seguinte à competência.

Os valores são editáveis no perfil do MEI — em janeiro de cada ano o DAS muda com o salário mínimo.

## Validação da dor (as 6 perguntas)

1. **Quem paga** — o MEI brasileiro (11 milhões+), ex.: a boleira que vende por encomenda e não sabe se o mês fechou no azul.
2. **Qual dor** — "não sei se estou devendo, se vou estourar o teto, nem se o mês deu lucro" — tudo espalhado ou invisível.
3. **O que ele usa hoje** — Portal do Simples + extrato do banco + planilha (ou nada).
4. **Quanto vale resolver** — evitar a exclusão do Simples (que tira o MEI do regime simplificado) e a dívida ativa (3,62 milhões de MEIs, R$ 12,57 bilhões).
5. **Como ele descobre** — busca, comunidade MEI, GitHub.
6. **Menor entregável que prova o valor** — o painel de saúde com semáforo e alertas (esta v1).

## Como rodar

### Demonstração local (sem Docker — SQLite)

```bash
npm install
npm run build:web
npm run build

# Conta de demonstração com dados de exemplo (só local, nunca em produção):
SEED_DEMO=true DEMO_PASSWORD='uma-senha-forte-aqui' npm run seed

npm start
# Abra http://localhost:3000 — entre com a conta demo pelo botão
# "Explorar com a conta de demonstração" (só aparece com SEED_DEMO=true)
```

Sem seed, crie sua conta na tela de login. A demonstração usa SQLite (`./data/mei-no-azul.sqlite`); nenhum dado sai da sua máquina.

### Produção (Docker Compose — Postgres)

```bash
cp .env.example .env
docker compose up --build
# http://localhost:3000
```

### Desenvolvimento

```bash
npm run dev        # back-end com reload (tsx watch)
npm run dev:web    # front-end em http://localhost:5173 (proxy para :3000)
npm test           # testes (SQLite)
npm run test:pg    # testes da API contra Postgres (TEST_DATABASE_URL)
npm run lint && npm run typecheck
```

## Stack

- **Back-end:** Node 24.24.0+ · Fastify 5 · TypeScript · Zod · argon2 · node-cron
- **Banco:** Postgres 16 (produção, Docker Compose) · SQLite via `better-sqlite3` (demonstração local, compatível com Node 24.24.0+) — mesma interface, dois drivers
- **Front-end:** React 19 · Vite 6 · Tailwind CSS 4 · gráficos SVG desenhados à mão (sem lib de gráficos)
- **Identidade visual:** azul-vivo `#1D4ED8` + verde `#10B981` + azul-claro `#EFF6FF` — "no azul" (saudável), confiança. Tipografia Plus Jakarta Sans + Inter.

## Segurança

- Autenticação por sessão (cookie `HttpOnly` + `Secure` em produção + `SameSite=Lax`, 1 h com renovação deslizante) e **CSRF double-submit** em toda mutação.
- Senha com **argon2id**, mínimo de 12 caracteres e checagem contra senhas vazadas (Have I Been Pwned, k-anonimato; lista local como fallback offline).
- **Bloqueio por conta** após 5 logins errados (15 min; 60 min a partir de 10 falhas) + rate limit na API (300 req/min) e no login (10/15 min por IP).
- **Validação Zod em toda entrada** (servidor); valores em centavos (inteiros, sem float); limite de payload de 1 MB; timeout de 30 s.
- **Isolamento por usuário**: toda query é filtrada por `user_id` no SQL; testes de IDOR (usuário B não lê/edita/apaga dado de A).
- **Trilha de auditoria só de acréscimo** (`audit_log` com trigger que impede UPDATE/DELETE) para login, perfil, lançamentos, DAS, dívidas e checklist.
- Headers de segurança via Helmet (CSP restritiva sem `unsafe-inline`, HSTS em produção, `nosniff`, `frame-ancestors 'none'`).
- CI bloqueante: **Gitleaks** (histórico completo), **npm audit** (HIGH/CRITICAL), **Semgrep** (SAST, ERROR bloqueia, SARIF no code scanning), **Trivy** na imagem Docker, **dependency review** em PRs. Actions fixadas por **SHA**.
- Sem segredo no código: credenciais só por variável de ambiente (ver `.env.example`).
- `NODE_ENV` é allowlist fail-closed (apelidos de produção como `prod`/`prd` contam como produção para cookie `Secure`, checagem de senha vazada e bloqueio do seed demo; valor desconhecido não sobe, sem `NODE_ENV` o padrão é produção e `npm run dev` fixa `development`).

Detalhes: `SECURITY.md` (como reportar vulnerabilidade) e `THREAT-MODEL.md` (modelo de ameaças, checklist da baseline e teste adversário). O teste adversário executado antes desta v1 está em `docs/teste-adversario.md`.
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/feedback/tags/qa81rur9aye5xtam0tdu5kc62/post.jsp — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.

## Estrutura

```
src/
  config.ts            # ambiente (sem segredo de sessão: tokens opacos no banco)
  server.ts            # Fastify: rotas, auth, CSRF, rate limit, CSP
  auth.ts              # argon2, sessões, bloqueio por conta, HIBP
  schemas.ts           # validação Zod de toda entrada
  store.ts             # interface de persistência
  store-sqlite.ts      # driver SQLite (demonstração)
  store-pg.ts          # driver Postgres (produção)
  services/health.ts   # cálculo da saúde (lógica pura, testada)
  services/csv.ts      # parser de CSV de lançamentos
  jobs.ts              # cron diário (limpeza de sessões)
  scripts/seed.ts      # seed de demonstração (só local)
migrations/            # esquema SQLite + Postgres (trilha de auditoria imutável)
web/                   # React + Vite + Tailwind (painel)
```

## Privacidade (LGPD)

Coletamos só o necessário para o painel funcionar: nome, e-mail, dados do MEI e os lançamentos que você registra. Nada é enviado a terceiros. Você pode pedir a exportação ou a exclusão dos seus dados a qualquer momento — escreva para o responsável pelo projeto (ver `SECURITY.md`). Senhas nunca são armazenadas em texto claro nem aparecem em logs.

## Próximos passos / Roadmap

- [ ] Lembrete do DAS por e-mail/WhatsApp (hoje o alerta é no painel)
- [ ] Histórico de dívidas mês a mês (para o alerta "dívida crescendo" com série real)
- [ ] Importação automática de extrato OFX
- [ ] Simulação de desenquadramento (o que acontece se estourar o teto)
- [ ] Exportação de relatório mensal em PDF
- [ ] MFA (TOTP) para a conta

## Licença

MIT — ver `LICENSE`.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm start
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
