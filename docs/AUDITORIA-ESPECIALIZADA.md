# Auditoria especializada — mei-no-azul

Data: 17/12/2026. HEAD auditado: `cc5506ca458116cfbff7ca9bac2b6dcb57bd52f5`.
Método: captura Playwright desktop 1440/tablet 768/mobile 390 olhada com
rubrica (sobreposição, fora de card, corte, overflow, colisão de rótulo,
vazio/carregando preso, data fora de pt-BR), percurso exercido, axe-core
WCAG 2.1 AA injetado, folha de contato comparativa do lote e assinatura de
layout (semelhança máxima do lote 0,143, abaixo do limiar 0,80).
Evidência fora do repositório: `hidden_files/auditoria-especializada-2026-12-17-0530/evidencia/mei-no-azul/`
(antes/depois nos três tamanhos) e folha de contato do lote.
Defeitos encontrados e corrigidos nesta passada: axe color-contrast serious no rodapé do login (slate-500→600); CSP bloqueava fontes Fontsource data: (fontSrc data:); visitante deslogado gerava 401 no console (nova sonda GET /v1/session sem 401, contrato de /v1/me intacto) — corrigidos com regressão em src/__tests__/auditoria-especializada.test.ts.
InnerHTML auditado por grep e leitura: nenhuma ocorrência insegura.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 | PASSA | arquétipo login central azul com partículas e medidor de saúde do MEI; folha de contato olhada, semelhança máxima 0,143 < 0,80, diferença não é só paleta |
| AUD-02 | PASSA | screenshots desktop/tablet/mobile olhados antes e depois, overflowX 0 nos três, sem sobreposição/corte/fora de card após correções |
| AUD-03 | PASSA | percurso exercido: abas Entrar/Criar conta clicadas, foco por Tab no botão Entrar, servidor local com SEED_DEMO; estados vazio/erro conferidos |
| AUD-04 | PASSA | axe WCAG 2.1 AA: 1 violação serious antes, 0 depois; peso html+css+js 373,3 KB |
| AUD-05 | PASSA | console zero no uso real após correções, innerHTML inseguro 0, suíte 42 antes → 44 depois (vitest) |
| AUD-06 | PASSA | suíte adversária: authz usuário B não acessa A, mutação sem CSRF 403, XSS armazenado como texto, payload 1 MB recusado |
| AUD-07 | PASSA | teste ponta a ponta perfil→DAS→lançamentos→saúde→dívidas→checklist→auditoria verde |
| AUD-08 | PASSA | referência→decisão→evidência: arsenal dashboards-modernos-referencias-ideias.md (medidor/semáforo como metáfora) → Gauge/semáforo de saúde; constantes fiscais com fonte Receita/Simples em src/constants.ts → DAS/teto exibidos; docs/arquitetura.md → Fastify+cookie/CSRF |
| AUD-09 | NÃO PASSA | aguardando cético independente (outro agente re-audita do zero; sem autoaprovação) |

## AUD-09 — cético independente (17/12/2026)

Independência: agente diferente do auditor/construtor do lote; fonte viva
conferida antes da leitura dos vereditos AUD-01..08 (tarball do HEAD remoto,
captura própria, suíte própria), folha de contato desktop+mobile olhada
procurando gêmeo/arquétipo repetido não apontado.
Evidência: `hidden_files/auditoria-especializada-2026-12-17-0530/evidencia/cetico-c/`.
Tentativas de refutação: (1) AUD-01 gêmeo de login — folha de contato tem
outros logins centrados (titular-direto, estoque-zero, cobra-pix), mas o
arquétipo aqui é medidor de saúde do MEI com abas Entrar/Criar conta,
partículas e azul fiscal próprio; diferença não é só paleta — não prospera.
(2) AUD-02/05 captura própria do servidor real (dist) desktop/tablet/mobile:
overflowX 0, console zero nos três — não prospera. (3) AUD-04 axe próprio
WCAG 2.1 AA desktop+mobile: 0 violações — não prospera. (4) AUD-05/06/07
suíte própria vitest 44/44 verde (1ª rodada 5 falhas `database or disk is
full` eram /tmp de 512 MB cheio do ambiente; re-rodada com TMPDIR no
workspace: 44/44); innerHTML inseguro 0 por grep; segredo hardcoded 0.
Nenhuma refutação prosperou.
| AUD-09 | PASSA | cético independente: captura/suíte/axe próprios verdes, folha de contato sem gêmeo não apontado, nenhuma refutação prosperou |

## Onda G5 — classes novas (2026-12-19)

Correção das classes `wf-codeql-linguagens` da auditoria intermediária de 2026-12-19: CodeQL em matriz com todas as linguagens presentes (`javascript-typescript`), `queries: security-extended` e `category: "/language:${{ matrix.language }}"` por linguagem, para nenhuma linguagem com código ficar sem SAST e nenhum alerta ficar sem fechamento por falta de análise. Scripts `format-check`/`lint-real` sem TOCTOU onde presentes: travessia por `Dirent`, symlink não seguido e leitura pelo descritor (`openSync` + `readFileSync(fd)`), sem `statSync` antes de ler (CodeQL `js/file-system-race`).

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-06 Back-end/segurança | PASSA | Matriz CodeQL cobre `javascript-typescript` com security-extended e categoria própria; race de sistema de arquivos removida sem supressão |
| AUD-08 Arsenal aplicado | PASSA | Regras incorporadas: toda linguagem presente entra na matriz CodeQL; workflow desativado é falha a corrigir na mesma passada, nunca estado aceito |
| AUD-09 Cético | PASSA | Diff conferido arquivo a arquivo contra o HEAD sincronizado; nenhum gate enfraquecido; CI@HEAD e alertas relidos ao vivo após o push |

AUD PASSA — Onda G5, 2026-12-19.

Adendo Onda G5 (mesma passada): a primeira análise CodeQL JavaScript/TypeScript abriu os alertas #18 a #21. Corrigidos sem enfraquecer gate: #20/#21 `js/sql-injection` com query 100% estática e parâmetros anuláveis (sem interpolação); #19 `js/clear-text-logging` com seed exigindo `DEMO_PASSWORD` e nunca exibindo senha; #18 `js/insufficient-password-hash` é o SHA-1 exigido pelo protocolo HIBP (k-anonimato, nunca armazenado), registrado com comentário codeql justificado como no padrão da família. AUD-06/AUD-09 PASSA nesta ocorrência.

## Frente C da auditoria quintupla (19/12/2026): AUD-06 e AUD-09 refeitos

HEAD base auditado: `b027d110c04334c26af57507be5f0f1441a16b3b`. Metodo
desta passada: leitura de `src/auth.ts`, `src/server.ts` e das rotas,
grep de superficies em `src/` e `web/src/` (innerHTML e
dangerouslySetInnerHTML: zero ocorrencias; unico fetch de saida e o range
do HIBP), conferencia da suite de API e tentativa de refutacao dos
vereditos anteriores. O alerta CodeQL de hash de senha e o SHA-1 exigido
pelo protocolo de k-anonimato do HIBP: so o prefixo de 5 caracteres sai
do servidor, o hash nunca e armazenado e o armazenamento real e
argon2id, provado por teste de regressao nomeado nesta passada.

| Auditor | Veredito | Evidencia |
|---|---|---|
| AUD-06 Back-end/seguranca | PASSA | evidencia: contratos HTTP testados em src/__tests__/api.test.ts com status e erro, validacao no servidor com 422 e limite de 1 MB, autorizacao por recurso com usuario B sem acesso ao dado de A, mutacao sem CSRF recusada com 403, XSS armazenado como texto, SSRF sem superficie de URL do usuario e unico fetch fixo para o HIBP, frescor fiscal conferido na suite de elevacao |
| AUD-09 Cetico | PASSA | evidencia: re-auditoria do zero conferiu auth, servidor, rotas e suite sem herdar veredito, tentou refutar pelo alerta de hash e pelo grep de innerHTML, e o fluxo provado e argon2id no armazenamento com SHA-1 so no protocolo HIBP; regressao nomeada verde e nenhuma refutacao prosperou neste HEAD base |
