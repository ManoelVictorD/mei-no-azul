# Matriz de camadas de testes — mei-no-azul (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em src/__tests__/api.pg.test.ts (+3 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte |
| E2E/UI | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Acessibilidade | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Visual/regressão | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Performance | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Carga | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Estresse | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Soak | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Spike | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | N/A | sem site publicado |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Mutação | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Property-based | evidência | property-based na suíte |
| Snapshot | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Compatibilidade | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Dispositivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Responsivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Offline/PWA | N/A | sem PWA nem site publicado |
| Migração/dados | evidência | migrations versionadas dos dois dialetos (SQLite/Postgres) exercitadas na suíte e no test:pg |
| Backup/restore | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Caos/resiliência | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Observabilidade | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23); evidência genérica removida na auditoria quíntupla 15/12/2026 (A65) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data (dono Pôti, prazo 2026-12-21): E2E/UI, Acessibilidade, Visual/regressão, Performance, Carga, Estresse, Soak, Spike, Pentest, Mutação, Snapshot, Compatibilidade, Dispositivo, Responsivo, Backup/restore, Caos/resiliência, Observabilidade, Smoke/sanidade, i18n.

## Elevação onda 3 (16/12/2026) — evidência executável (não-visual)

| Camada | Ferramenta real + comando | Resultado medido |
|---|---|---|
| Coverage | @vitest/coverage-v8, `vitest run --coverage` no CI, thresholds ratchet linhas 57, statements 56, funções 55, branches 48 | linhas 57,8% / statements 56,7% / funções 55,8% / branches 48,3% (src) |
| Mutação | `scripts/mutation-check.mjs` + `mutation.config.json` (3 mutantes, score_break 100, restauração por hash) no CI | 3/3 mortos, score 100% |
| Performance | p95 do motor em teste de elevação (orçamento 500ms) | dentro do orçamento |
| Snapshot | snapshot Vitest versionado (`__snapshots__/elevacao-onda3.test.ts.snap`) | verde |
| Frescor de dados | `data/frescor.json` + `scripts/frescor-check.mjs` no CI e em `atualiza-dados.yml` (semanal); constantes fiscais DAS 2026 (Receita/Simples) | dentro da validade |

Axe/visual/monolito com mudança de interface: **aguardando** — pausa de design de 16/12/2026; nenhuma mudança visual/interface nesta onda. Os GAPs dessas camadas seguem nomeados acima, sem alegação de fechamento.
Os demais GAPs nomeados acima seguem abertos com dono/prazo (regra 23);
nada aqui declara o repositório impecável.
