# Teste adversário — mei-no-azul v1.0.0 (2026-12-07)

> Executado antes do primeiro push público, contra o servidor local (SQLite)
> e contra o código. Cada vetor: o que foi tentado, o que aconteceu, o veredito.
> Vetores burlados: **zero**.

## Vetores tentados

| # | Vetor | Como foi tentado | Resultado | Veredito |
|---|---|---|---|---|
| 1 | Bypass de autenticação | `GET /v1/health`, `/v1/transactions`, `/v1/checklist`, `/v1/audit` sem cookie | 401 genérico, sem detalhe | ✅ Bloqueado |
| 2 | Sessão forjada | Cookie `mei_session` com valor aleatório | 401; cookie limpo | ✅ Bloqueado |
| 3 | Sessão de outro usuário | Token de sessão válido de A usado para ler dado de B (via API direta) | Cada sessão só vê o próprio `user_id` | ✅ Bloqueado |
| 4 | IDOR — ler/editar/apagar dado de outro usuário | Usuário B: `PUT/DELETE /v1/transactions/:id` de A; `POST /v1/das/:id/pay` de A | 404 (sem vazar existência) | ✅ Bloqueado |
| 5 | CSRF | `POST /v1/transactions` autenticado sem `x-csrf-token` e com token errado | 403 | ✅ Bloqueado |
| 6 | Força bruta no login | 6 logins errados na mesma conta | 5× 401, 6ª → 429 `ACCOUNT_LOCKED` | ✅ Bloqueado |
| 7 | Enumeração de usuário | Login com e-mail inexistente vs. senha errada em e-mail existente | Mesma resposta 401 genérica nos dois casos | ✅ Bloqueado |
| 8 | SQL injection | `description` com `' OR '1'='1`, `'; DROP TABLE users; --` em criação de lançamento | Armazenado como texto; tabela intacta; query parametrizada | ✅ Bloqueado |
| 9 | XSS armazenado | `description` com `<script>alert(1)</script>` e `<img onerror>` | Armazenado como texto; devolvido em JSON; React escapa na renderização; CSP `script-src 'self'` | ✅ Bloqueado |
| 10 | Entrada malformada | Valor negativo, valor string no lugar de número, data `2026-02-30`, competência `2026-13`, CNPJ com 13 dígitos | 422 com campo e motivo, sem detalhe interno | ✅ Bloqueado |
| 11 | Payload gigante | `POST /v1/transactions/import` com CSV de 2 MB | 413/400 (limite de 1 MB) | ✅ Bloqueado |
| 12 | CSV malicioso | CSV com 1001 linhas; cabeçalho incompleto; valores `abc`; datas impossíveis | Recusado ou linhas inválidas listadas em `errors` sem quebrar o resto | ✅ Bloqueado |
| 13 | Erro sem vazar informação | Requisições que forçam 401/404/422/500 | Corpo só com `code` + `message` genérica; nenhum stack trace, caminho ou nome de tabela | ✅ Bloqueado |
| 14 | Troca de senha sem a atual | `POST /v1/auth/change-password` com `currentPassword` errado | 401 | ✅ Bloqueado |
| 15 | Senha vazada | Cadastro com senha de lista pública (`senha1234567`, 12 caracteres) | 422 `PASSWORD_LEAKED` | ✅ Bloqueado |
| 16 | Logout não invalida | Reutilizar o cookie após `POST /v1/auth/logout` | 401 | ✅ Bloqueado |
| 17 | Escalação via checklist | `PUT /v1/checklist` com `itemKey` fora da lista padrão | 422 (só itens conhecidos) | ✅ Bloqueado |
| 18 | Geração de DAS sem perfil | `POST /v1/das/generate` sem perfil do MEI | 422 `PROFILE_REQUIRED` | ✅ Bloqueado |

## Cobertura automatizada

Os vetores 1, 2, 4, 5, 6, 8, 9, 10, 11, 13, 15 e 16 estão cobertos por testes em
`src/__tests__/api.test.ts` (rodam no CI a cada push). Os demais foram
verificados manualmente contra o servidor local em 2026-12-07.

## Limitações conhecidas (honestas)

- A checagem HIBP depende de rede: sem internet, cai para a lista local de senhas comuns (o mínimo de 12 caracteres continua valendo).
- A conta de demonstração (`POST /v1/auth/demo-login`) só existe com `SEED_DEMO=true` e é **bloqueada em produção** (`NODE_ENV=production` → 404).
- Sem confirmação de e-mail no cadastro (ver exceção E4 no `THREAT-MODEL.md`).
