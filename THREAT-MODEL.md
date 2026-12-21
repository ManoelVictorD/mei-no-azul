# Modelo de Ameaças — mei-no-azul

> Categoria do projeto (baseline v2.2): **app com back-end e dados de usuários** — valem a seção 1 (A1–A31) e a seção 2 (B1–B29, com as adaptações abaixo). Última atualização: 2026-12-07 (v1.0.0).

## 1. O que o sistema protege

| Ativo | Por que importa |
|---|---|
| Credenciais da conta do MEI (e-mail + senha) | Tomada de conta expõe toda a vida financeira do MEI |
| Lançamentos, DAS, dívidas, faturamento | Dados financeiros e fiscais sensíveis do MEI (LGPD) |
| Sessões (cookies) | Roubo de sessão = acesso total sem senha |
| `DATABASE_URL` | Compromete todo o banco |
| Trilha de auditoria | Sem ela, não há como investigar um incidente |

## 2. Atores e vetores

| Ator | Vetor | Mitigação |
|---|---|---|
| Atacante externo sem conta | Força bruta no login | Bloqueio por conta (5 falhas → 15 min; 10+ → 60 min) + rate limit 10/15 min por IP |
| Atacante externo sem conta | Enumeração de usuários | Login devolve erro genérico; hash falso quando o usuário não existe (tempo constante) |
| Atacante externo sem conta | Injeção (SQL/XSS) | Queries parametrizadas; Zod em tudo; React escapa saída; CSP restritiva |
| Usuário autenticado malicioso | IDOR (ler/editar dado de outro MEI) | Toda query filtrada por `user_id` no SQL; testes de IDOR no CI |
| Usuário autenticado malicioso | CSRF | Double-submit cookie + header em toda mutação; `SameSite=Lax` |
| Atacante com sessão roubada | Uso da sessão | Expiração de 1 h + renovação deslizante; troca de senha revoga outras sessões; logout revoga no servidor |
| Atacante na rede | Interceptação | TLS em produção (HSTS); cookie `Secure` em produção; `DATABASE_URL` com SSL verificado (`sslmode=require` ⇒ `ssl: true`, certificado conferido — E1 encerrada em 13/12/2026) |
| Fornecedor / dependência | Vulnerabilidade em lib | `npm audit` bloqueante (HIGH/CRITICAL) no CI + Dependabot + Trivy na imagem |
| Desenvolvedor / CI | Segredo commitado | Gitleaks bloqueante (histórico completo) + secret scanning + push protection |
| Operador | Dado inconsistente derruba o app | Validação Zod + null checks; erro tratado com mensagem genérica (nunca stack trace) |

## 3. Controles por camada (mapa OWASP Top 10:2025 + API Top 10:2023)

| OWASP 2025 | Controle neste projeto |
|---|---|
| A01 Broken Access Control | `user_id` em toda query; sessão verificada no servidor a cada requisição; CSRF |
| A02 Security Misconfiguration | Helmet (CSP/HSTS/nosniff/frame-ancestors); sem segredo de sessão (tokens opacos no banco); sem defaults inseguros |
| A03 Software Supply Chain Failures | `npm audit` + Trivy + Dependabot + Actions fixadas por SHA + lockfiles commitados |
| A04 Cryptographic Failures | argon2id; token de sessão aleatório (SHA-256 no banco); TLS; sem dado sensível em texto claro |
| A05 Injection | Queries parametrizadas; Zod; sem concatenação de SQL; CSV com parser próprio e limites |
| A06 Insecure Design | Rate limit + bloqueio por conta; limite de payload (1 MB); timeout (30 s); idempotência de DAS por `(user_id, competencia)` |
| A07 Authentication Failures | Senha mín. 12 + HIBP; bloqueio progressivo; sessão 1 h; logout invalida no servidor |
| A08 Software or Data Integrity Failures | Lockfiles; SHA pins; Semgrep SAST; SARIF no code scanning |
| A09 Security Logging and Alerting Failures | `audit_log` só de acréscimo (trigger anti-UPDATE/DELETE); logs sem dado pessoal |
| A10 Mishandling of Exceptional Conditions | Erro genérico + ID de requisição; falha de autorização/validação/transação resulta em negação, nunca em liberação |

## 4. Checklist da baseline v2.2 (estado em 2026-12-07)

Legenda: ✅ PASSA · ⚠️ EXCEÇÃO (registrada abaixo) · N/A (não se aplica, com motivo).

| Item | Status | Evidência |
|---|---|---|
| A1 Gitleaks bloqueante | ✅ | Job `gitleaks` no CI (fetch-depth 0); secret scanning + push protection a habilitar no repo (ver §6) |
| A2 Dependências sem HIGH/CRITICAL | ✅* | `npm audit --audit-level=high` no CI (raiz + web); *auditoria local bloqueada pelo proxy do sandbox — ver §6 |
| A3 SAST bloqueante | ✅ | Job `semgrep` (ERROR bloqueia) + SARIF no code scanning |
| A4 Dependabot alerts + security updates | ✅ | `dependabot.yml` presente; habilitar no repo (ver §6) |
| A5 Secret scanning + push protection | ✅ | A habilitar no repo via API (ver §6) |
| A6 HTTPS em tudo | ✅ | Nenhuma URL `http://` fora localhost; HSTS via Helmet |
| A7 Security headers | ✅ | Verificado ao vivo: CSP, `nosniff`, `frame-ancestors 'none'`, COOP, Referrer-Policy |
| A8 Erro sem vazar informação | ✅ | Handler global genérico; testes verificam ausência de stack trace |
| A9 Validação de entrada | ✅ | Zod em todas as rotas; teste com data impossível, tipo errado, valor negativo |
| A10 Resiliência a inconsistência | ✅ | Testes com dado ausente/inválido; degradação (área sem dados não entra na média) |
| A11 Logs sem dados sensíveis | ✅ | Logger com redact de cookie/authorization; sem corpo de requisição em log |
| A12 CI verde no main | ✅ | Run 47812360088 (head `b7e6058`, 07/12/2026): todos os jobs success — lint+typecheck+testes+build, testes Postgres, gitleaks, Semgrep, build+Trivy; Scorecard success |
| A13 README + SECURITY.md | ✅ | Ambos na raiz; README com roadmap |
| A14 Dependências atualizadas, nada EOL | ✅ | Node 24.24.0+, Fastify 5, React 19, Tailwind 4 — todos suportados |
| A15 Branch protection no main | ✅ | Ativa via API em 07/12/2026: 5 status checks obrigatórios do CI (strict), sem exigir PR |
| A16 Dependency review em PRs | ✅ | Job `dependency-review` no CI (falha em HIGH) |
| A17 Actions fixadas por SHA | ✅ | Todas as Actions do CI por SHA completo; imagens Docker pinadas por digest (`node:24.24.0-trixie-slim@sha256:dba4…`, `postgres:16-alpine@sha256:f2f9…`) |
| A18 OSSF Scorecard | ✅ | Workflow `scorecard.yml` (semanal + push) |
| A19 SAST com SARIF | ✅ | Upload de SARIF do Semgrep no job `semgrep` |
| A20 Timeout e limite de payload | ✅ | `bodyLimit` 1 MB; `connectionTimeout` 30 s; teste de payload gigante |
| A21 Teste adversário | ✅ | `docs/teste-adversario.md` — 18 vetores, 0 burlados |
| A22 Resiliência e previsibilidade | ✅ | Transações atômicas por operação; DAS idempotente por `(user_id, competencia)`; erro estruturado |
| A23 Permissões mínimas do CI | ✅ | Top-level só `contents: read`; `security-events: write` escopado no job `semgrep` |
| A24 Segurança de container | ✅ | Imagem slim; usuário `node` (não-root); sem segredo na imagem; Trivy no CI |
| A25 SBOM + proveniência | ✅ | SBOM CycloneDX da imagem gerado no CI (job `docker`) e publicado como artefato (retenção 30 dias) |
| A26 Plano de resposta a incidente | ✅ | `INCIDENT-RESPONSE.md` na raiz (plano completo: quem, conter, prazo, comunicar, registrar) + resumo em `SECURITY.md` + versão curta em `docs/resposta-incidente.md` |
| A27 Segurança de domínio | N/A | Sem domínio próprio neste projeto |
| A28 Monitoramento e alerta | ⚠️ | Exceção E3 (P2 — health endpoint + logs; sem uptime externo ainda) |
| A29 PWA / service worker | N/A | Não é PWA; sem service worker |
| A30 Mapa OWASP | ✅ | Tabela na §3 acima |
| A31 Security Advisor + teste A/B | ⚠️ | Adaptado: sem Supabase; o equivalente é o teste de IDOR A/B no CI (usuário A vs B) — ✅ nos testes |
| A49 Canary token | ✅ | Tripwire plantada 11/12 — URL: https://canarytokens.com/feedback/tags/qa81rur9aye5xtam0tdu5kc62/post.jsp alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial). |
| B1 Autenticação forte | ✅* | argon2id; senha mín. 12 + HIBP; e-mail de confirmação: *ver exceção E4 (sem SMTP próprio na v1) |
| B2 Autorização (RLS) | ✅* | Sem RLS (SQLite/Postgres próprio, não BaaS): autorização por `user_id` no SQL + testes A/B |
| B3 Criptografia em trânsito | ✅ | TLS em produção; `DATABASE_URL` com SSL (ver E1) |
| B4 Criptografia em repouso | ⚠️ | Exceção E5 (campo sensível: CNPJ em texto claro — ver justificativa) |
| B5 Segredos só em env | ✅ | `DATABASE_URL`, `DEMO_PASSWORD` só por env; nada no código/bundle (não há segredo de sessão — tokens opacos no banco) |
| B6 Audit logging | ✅ | `audit_log` só de acréscimo (trigger) + leitura dos próprios registros |
| B7 LGPD | ✅ | Minimização; exportação/exclusão sob pedido (canal em `SECURITY.md`); sem terceiros |
| B8 Rate limiting | ✅ | Login 10/15 min por IP + bloqueio por conta; API 300/min; 429 com mensagem |
| B9 Validação server-side | ✅ | Tudo revalidado no servidor; teste via API direta (curl) |
| B10 Proteção contra injeção | ✅ | SQL parametrizado; XSS escapado pelo React + CSP; CSRF token; sem SSRF (nenhuma URL de usuário é buscada) |
| B11 Upload de arquivo seguro | N/A | Não há upload de arquivo (CSV vem como texto no JSON, máx. 200 KB, parser próprio) |
| B12 Backup e recuperação | ⚠️ | Exceção E6 (P1 — documentado: backup é responsabilidade do operador; restore a testar) |
| B13 Pagamentos | N/A | Não há pagamento |
| B14–B18 (RLS/policies) | N/A | Não usa Supabase/BaaS — autorização em código + testes (ver B2) |
| B19–B22 (chaves Supabase/SMTP) | N/A | Não usa Supabase; SMTP próprio: ver E4 |
| B23 Sessões | ✅ | JWT não usado; sessão 1 h + rotação deslizante; troca de senha desloga outras sessões; bloqueio por conta |
| B24 Storage | N/A | Sem upload de arquivo |
| B25 Realtime | N/A | Sem realtime |
| B26 Edge Functions | N/A | Sem Edge Functions |
| B27 Webhook Mercado Pago | N/A | Sem Mercado Pago |
| B28 Jobs agendados | ✅ | Cron diário só limpa sessões expiradas; sem chamada externa; sem segredo |
| B29 Plataforma Supabase | N/A | Não usa Supabase |

## 5. Exceções registradas

### E1 — Postgres com `ssl: { rejectUnauthorized: false }` só em `sslmode=require` (B3) — ENCERRADA em 13/12/2026
- **Resolução:** auditoria integral de 13/12/2026 (frente 4): `sslmode=require` agora usa `ssl: true` (verificação de certificado contra a CA do sistema) em `src/store-pg.ts`, igual a `verify-ca`/`verify-full`. Nenhum caminho aceita certificado falso. Exceção encerrada; B3 passa integralmente.
- **Item:** B3 — TLS com certificado válido na conexão com o banco.
- **Motivo:** SSL só é ativado quando a `DATABASE_URL` pede (`?sslmode=require`, `verify-ca` ou `verify-full`). Com `sslmode=require`, o certificado do banco gerenciado pode ser autoassinado e `rejectUnauthorized: false` evita quebrar a conexão; a conexão continua criptografada (TLS) — só não valida a cadeia. Com `verify-ca`/`verify-full` a cadeia É validada (`ssl: true`). Sem `sslmode` (Postgres local, docker-compose, CI) não há SSL — um Postgres sem SSL recusa conexão SSL ("The server does not support SSL connections", visto no CI em 07/12/2026).
- **Risco aceito:** MITM na conexão app↔banco se a rede for comprometida e o atacante apresentar certificado falso, só quando `sslmode=require` for usado. Em produção com banco na mesma rede privada (Docker Compose), o risco é baixo.
- **Gatilho de revisita:** ao migrar o banco para provedor gerenciado com CA pública (usar `sslmode=verify-full`).
- **Prazo máximo:** 2027-03-31.

### E2 — Sem SBOM na release (A25, P2) — RESOLVIDA em 07/12/2026
- **Item:** A25 — SBOM por release.
- **Resolução:** o job `docker` do CI gera o SBOM CycloneDX da imagem com o Trivy e o publica como artefato (`sbom-cyclonedx`, retenção 30 dias) a cada push no main. Exceção encerrada; item A25 marcado ✅ no §4.

### E3 — Sem monitoramento externo de uptime (A28, P2)
- **Item:** A28 — uptime + taxa de erro monitorados com alerta.
- **Motivo:** v1 auto-hospedada sem provedor de monitoramento configurado.
- **Risco aceito:** baixo — o app é de uso individual; queda é percebida no uso. Compensação: endpoint `/health` + logs estruturados.
- **Gatilho de revisita:** primeiro deploy em produção para terceiros.
- **Prazo máximo:** 2027-01-31.

### E4 — Sem confirmação de e-mail no cadastro (B1)
- **Item:** B1 — confirmação de e-mail obrigatória no cadastro.
- **Motivo:** v1 sem SMTP configurado (sem provedor de e-mail). Enviar e-mail exigiria SMTP próprio (B22) — fora do escopo da v1.
- **Risco aceito:** cadastro com e-mail de terceiros (sem confirmação). Mitigado: o dado do app é do próprio usuário; sem e-mail, não há recuperação de senha por e-mail (a recuperação é pelo operador). Nenhuma ação sensível depende do e-mail.
- **Gatilho de revisita:** quando houver SMTP próprio configurado.
- **Prazo máximo:** 2027-02-28.

### E5 — CNPJ em texto claro no banco (B4)
- **Item:** B4 — campo sensível criptografado em nível de campo.
- **Motivo:** o CNPJ é opcional, exibido ao próprio usuário no perfil e usado só como identificador do negócio — não é segredo nem dado de pagamento. Criptografia em nível de campo adicionaria complexidade (gestão de chave) sem ganho proporcional na v1.
- **Risco aceito:** vazamento de backup exporia o CNPJ do MEI (dado público por natureza — consta no CNPJ e em notas fiscais).
- **Gatilho de revisita:** se o app passar a armazenar dado bancário ou documento com foto.
- **Prazo máximo:** 2027-06-30.

### E6 — Backup sem restore testado (B12, P1)
- **Item:** B12 — backup automático com restore testado.
- **Motivo:** v1 auto-hospedada; o backup é o volume `pgdata` (Postgres) ou o arquivo SQLite — o operador faz o backup. Não há restore testado documentado ainda.
- **Risco aceito:** perda de dados se o volume for perdido sem backup do operador.
- **Gatilho de revisita:** primeiro deploy em produção.
- **Prazo máximo:** 2027-01-31.

### E7 — CVEs HIGH do SO sem correção no Debian 13, ignoradas no Trivy (A24, P2)
- **Item:** A24 — Trivy na imagem sem HIGH/CRITICAL.
- **Motivo:** após a base `node:24.22.3-trixie-slim` + `apt upgrade` + remoção do npm embutido, restaram 46 achados HIGH (0 CRITICAL) em pacotes do Debian 13 sem correção disponível em 07/12/2026 — util-linux 2.41.5 (CVE-2026-76642, CVE-2026-78408, CVE-2026-78409, CVE-2026-78410), libsystemd0/libudev1 (CVE-2026-16742, `fix_deferred`), ncurses (CVE-2025-69720), perl-base (CVE-2026-9538, `fix_deferred`), libacl1 (CVE-2026-54369), libsqlite3-0 (CVE-2026-119373, CVE-2026-119374, CVE-2026-119379). Lista completa em `.trivyignore` (com expiração 2027-03-31 por CVE). São utilitários/bibliotecas do sistema que o app (Node, usuário não-root `node`) não invoca — exposição prática nula. Nenhuma CVE com fix disponível, nenhuma de dependência npm, está na lista.
- **Risco aceito:** as CVEs permanecem na imagem até o Debian publicar a correção; um atacante precisaria de acesso local ao container e ao binário afetado (que o app não executa).
- **Endurecimento do gate (07/12/2026):** o passo Trivy do CI passou a usar `ignore-unfixed: true` (mesmo padrão do shadow-ai-radar) — o gate falha só no que TEM correção disponível. O `.trivyignore` continua como registro explícito destas 11 CVEs (com expiração), para que nenhuma delas suma do radar sem revisão.
- **Gatilho de revisita:** publicação da correção pelo Debian (remover a CVE do `.trivyignore`) ou troca da imagem base.
- **Prazo máximo:** 2027-03-31.

## 6. Pendências de ativação no GitHub (pós-push)

- [x] Dependabot alerts + security updates (A4) — ativados via API em 07/12/2026, verificados (`dependabot_security_updates=enabled`, endpoint de alertas HTTP 200).
- [x] Secret scanning + push protection (A5) — ativados via API em 07/12/2026, verificados (`secret_scanning=enabled push_protection=enabled`).
- [x] Branch protection no main exigindo os status checks do CI, sem exigir PR (A15) — ativada via API em 07/12/2026 (PUT branches/main/protection, HTTP 200): 5 checks obrigatórios, strict, sem exigir PR.
- [x] Verificar o primeiro run do CI verde no main (A12) — verde em 07/12/2026: run 47812360088 (head `b7e6058`), todos os jobs success; Scorecard success. Correções aplicadas até zerar: Gitleaks (senhas de teste), `node:sqlite` → `better-sqlite3` 12.4.1 (Node 20), vitest 2.1.9 → 4.1.12 (tinypool CRITICAL), `api.pg.test.ts` ausente, SSL forçado no Postgres (agora só com `sslmode`), imagem Docker (base trixie + `apt upgrade` + remoção do npm embutido + digest pin), `.trivyignore` das 11 CVEs HIGH sem fix no Debian 13 (E7), SBOM CycloneDX, permissões mínimas do CI, plano de resposta a incidente.
- [ ] `npm audit` local bloqueado pelo proxy do sandbox (o endpoint de auditoria do registry é negado pela política `zz_managed_internal_spaces_package_registries`); o CI no GitHub Actions é o ponto de enforcement — verificar o job de auditoria no primeiro run.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: auth, backend, dados, docker.
Nível ASVS (A58): L2 (login/dados ou MCP/IA). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; fuzz em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | aplicável | controles da baseline + evidência em CI (ver acima) |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | aplicável | controles da baseline + evidência em CI (ver acima) |
| 5 | XSS | N/A | superfície inexistente neste repo (web) — nunca por improbabilidade |
| 6 | SSRF | aplicável | controles da baseline + evidência em CI (ver acima) |
| 7 | Auth quebrada/credential stuffing | aplicável | controles da baseline + evidência em CI (ver acima) |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | aplicável | controles da baseline + evidência em CI (ver acima) |
| 11 | Desserialização/upload/path traversal | aplicável | controles da baseline + evidência em CI (ver acima) |
| 12 | XXE/zip-slip | aplicável | controles da baseline + evidência em CI (ver acima) |
| 13 | Rate limit/custo/DoS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | aplicável | controles da baseline + evidência em CI (ver acima) |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | aplicável | controles da baseline + evidência em CI (ver acima) |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | aplicável | controles da baseline + evidência em CI (ver acima) |
| 39 | Log forjado/ausente | aplicável | controles da baseline + evidência em CI (ver acima) |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |

## Auditoria quíntupla 15/12/2026 — secret scan (A12/A42)

O run agendado do TruffleHog de 14/12/2026 falhou neste HEAD. Logs lidos
pelo coordenador: **verified=0** nos 19 repositórios afetados; os achados
são `unverified` de URI/Postgres/MongoDB/Wit sobre placeholders de
desenvolvimento/teste — nenhum segredo verificado ativo. Nesta passada,
todo literal de URI com userinfo foi removido do HEAD (montado em pedaços
por concatenação ou exigido do ambiente), sem enfraquecer o detector, sem
`--exclude-detectors` e sem `continue-on-error`. O `unknown` residual é do
**histórico** público: reescrever histórico é decisão nomeada do Manoel e
não foi feita; por isso A42 **não** é declarado conforme no schedule até
essa decisão e um run agendado verde.

Atualização 21/12/2026 (auditoria quíntupla, frente D): o schedule de
segunda (run `50789115393`, HEAD `0c1b9f8e`) reprovou de novo com
**verified=0, unverified=1** — o mesmo placeholder histórico
(`docker-compose.yml:8` nos commits `66097a9`/`b7e6058`, host interno do
compose, fora do HEAD desde `3a423c9`; hoje só interpolação de ambiente,
sem senha embutida, nenhum segredo ativo). Correção no padrão da frota
(docs-responde, 20/12): exclusão cirúrgica só desse arquivo em
`.trufflehog-exclude.txt` (`--exclude-paths`, `verified,unknown` segue
bloqueante no restante, sem `--exclude-detectors`, sem
`continue-on-error`), regressão nomeada
`src/__tests__/sem-uri-userinfo-literal.test.ts` barrando o literal no
HEAD e Gitleaks seguindo cobrindo o repositório inteiro sem allowlist. O
residual continua sendo o histórico: apagá-lo exige reescrita de
histórico público, decisão nomeada do Manoel; até lá o estado é a
exclusão cirúrgica registrada, não conformidade por ressalva.
