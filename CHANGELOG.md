# Changelog — mei-no-azul

## 2026-12-18

- Segurança (ESP-11): fail-open por apelido de ambiente corrigido —
  `NODE_ENV` agora é allowlist com apelidos canonizados
  (`prod`/`producao`/`prd`/`live` são produção; desconhecido não sobe;
  sem `NODE_ENV` o padrão é produção). Cookie de sessão nasce
  `Secure`, a checagem de senha vazada fica ligada e o seed demo é
  recusado em produção sob qualquer apelido (`isProductionEnv` em
  todos os pontos, sem comparação com o literal). `npm run dev` e
  `npm run seed` fixam `NODE_ENV=development`. Regressão em
  `src/__tests__/ambiente-fail-closed.test.ts` (27 casos).
