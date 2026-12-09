# Arquitetura — mei-no-azul

## Visão geral

```
┌─────────────────────────────┐
│  Navegador (React + Vite)   │  Painel de saúde, lançamentos,
│  servido pelo próprio       │  DAS/dívidas, checklist, perfil
│  Fastify em / (SPA)         │
└──────────────┬──────────────┘
               │ HTTPS (produção) · mesma origem
               │ cookie HttpOnly + CSRF double-submit
┌──────────────▼──────────────┐
│  Fastify 5 (Node 24.22.3+)       │
│  · Helmet (CSP/HSTS)        │
│  · rate-limit (300/min)     │
│  · Zod em toda entrada      │
│  · erro genérico + requestId│
│  · node-cron (limpeza diária│
│    de sessões)              │
└──────────────┬──────────────┘
               │ Store (interface)
      ┌────────┴────────┐
      │                 │
┌─────▼──────┐  ┌───────▼───────┐
│ Postgres 16│  │ SQLite        │
│ (produção, │  │ (demonstração │
│ Docker)    │  │ local, via    │
│            │  │ better-sqlite3│
└────────────┘  └───────────────┘
```

## Decisões

- **Monólito modular, não microsserviços.** Um MEI por conta, um servidor só: Fastify serve a API e o front-end. Menos partes móveis, menos custo, mais fácil de operar — e suficiente para o escopo.
- **Dois drivers, uma interface.** Produção é Postgres (o que o operador espera); a demonstração local é SQLite embutido no Node (sem Docker na máquina de demonstração). O SQL é escrito com `?` e traduzido para `$n` no driver Postgres; os dois esquemas vivem em `migrations/` e têm a mesma estrutura.
- **Dinheiro em centavos (inteiro).** Nada de float para valor: `amount_cents` é `INTEGER` com CHECK. O front converte `1.234,56` ↔ centavos.
- **Saúde como função pura.** `src/services/health.ts` recebe os dados e devolve áreas, nota e alertas — sem I/O, 100% testável. A API só busca os dados e chama a função.
- **Sessão no servidor, não JWT.** Token aleatório de 256 bits; no banco, só o SHA-256. Revogação é imediata (logout, troca de senha). Expiração de 1 h com renovação deslizante.
- **Trilha de auditoria só de acréscimo.** `audit_log` com trigger que recusa UPDATE/DELETE nos dois bancos. A leitura é só dos próprios registros (`GET /v1/audit`).
- **Front-end sem lib de gráficos.** O medidor e o gráfico mensal são SVG desenhados à mão — menos dependências, menos superfície de auditoria, controle total da identidade visual.
- **Sem consulta a portais do governo.** O app trabalha com dados informados/importados; a limitação está escrita no README, no rodapé do painel e no `THREAT-MODEL.md`.

## Fluxos principais

1. **Cadastro → perfil → DAS do ano.** O usuário cria a conta, completa o perfil do MEI (atividade → valor do DAS 2026), gera as 12 guias (idempotente por `(user_id, competencia)`) e marca cada uma como paga.
2. **Lançamentos → saúde.** Receitas/despesas (manual ou CSV) alimentam o faturamento do ano, o caixa do mês e a série mensal. A saúde é recalculada a cada leitura — nunca há dado "velho" no painel.
3. **Alertas.** Calculados junto com a saúde, na mesma fonte de verdade: DAS vencendo/atrasado, teto (80%/95%/estourado), caixa negativo, dívida vencida/crescendo.
4. **Checklist.** Itens fixos (10) com estado por usuário; o progresso é a fração de itens feitos.

## Modelo de dados

`users` · `sessions` · `login_attempts` · `mei_profiles` · `transactions` ·
`das_records` (único por `user_id + competencia`) · `debts` ·
`checklist_items` (único por `user_id + item_key`) · `audit_log` (só acréscimo).

Toda tabela de dado de usuário tem `user_id` com FK para `users(id)` e índice por
`(user_id, data/competencia)`. CHECKs de domínio no banco (valores > 0, enums,
tamanhos) reforçam a validação Zod da API.
