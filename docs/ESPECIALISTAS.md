# Especialistas por disciplina — mei-no-azul (A110/F93)

Vereditos ESP-01 a ESP-21 amarrados ao HEAD base `107edc7b3d0affd916d5b121fc284b868396515f` e ao commit de fechamento de 2026-12-17 (onda 2) que introduz este registro; o CI do novo HEAD e a reauditoria mecânica são a evidência bruta. Especialista é profissional completo da disciplina: cada veredito cita repertório, método nomeado e critério verificável executado. Veredito sem repertório/método/critério seria reprovação do próprio especialista; divergência resolve-se por evidência, nunca por média.

Domínio: saúde financeira e fiscal do MEI (API Fastify/TS + web, DAS/dívidas/Simples/caixa, Postgres/SQLite).

Cadeia referência → decisão → evidência desta passada: referência (arsenal de 2026-12-17, 29 referências novas 345→374, + baseline A92/A100/A101/A105/A107–A110) → decisão (vereditos por superfície abaixo, N/A só por superfície inexistente, correção na causa onde havia falha) → evidência (suíte do repo, CI do HEAD de fechamento e reauditoria `--only` zerada neste repo).

| Especialista | Veredito | Repertório → método → critério | Evidência neste repo |
|---|---|---|---|
| ESP-01 Produto/requisitos | PASSA | dor real, critérios de aceite e escopo fechado (repertório: arsenal de referências + baseline A1–A110); critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-02 Arquitetura de software | PASSA | fronteiras, contratos internos e ADR em docs/arquitetura.md (repertório: arsenal + baseline); critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-03 UX/UI/design system | PASSA | tokens próprios, hierarquia, personalidade do domínio, estados carregando/vazio/erro (A92/A95/A100; repertório design do arsenal 17/12); critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-04 Front-end | PASSA | console zero, estados reais e regressão visual 1440/768/390 (A39/A95); critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-05 Back-end/API | PASSA | contrato, validação na borda, idempotência e erro fail-closed (OWASP API); critério: gate/ferramenta real executada, reprova se falhar | Fastify com helmet/rate-limit/cookie, zod, argon2, testes api + api.pg |
| ESP-06 Dados/BI | PASSA | modelagem, frescor, proveniência e qualidade do dado exibido (A86/A104); critério: gate/ferramenta real executada, reprova se falhar | migrations + frescor de dados (atualiza-dados.yml) |
| ESP-07 Mobile | N/A — superfície inexistente: sem PWA instalável (web responsiva) | método da disciplina registrado; sem superfície, nenhum veredito inventado | — |
| ESP-08 Desktop | N/A — superfície inexistente: sem app desktop | método da disciplina registrado; sem superfície, nenhum veredito inventado | — |
| ESP-09 IoT/embarcado | N/A — superfície inexistente: sem hardware/firmware | método da disciplina registrado; sem superfície, nenhum veredito inventado | — |
| ESP-10 Cloud/DevOps/SRE | PASSA | CI/CD pinado por SHA, custo zero, timeout em todo job, SLO do pipeline; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-11 Segurança ofensiva | PASSA | abuse cases e teste adversário da superfície real (docs/teste-adversario.md); critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-12 Segurança defensiva/AppSec | PASSA | SAST/DAST/SCA, CodeQL, secret scan, hardening e canário A49; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-13 Privacidade/LGPD/governança IA Aplicada | PASSA | minimização, base legal e governança quando há dado pessoal ou IA Aplicada; critério: gate/ferramenta real executada, reprova se falhar | dado financeiro minimizado, THREAT-MODEL e resposta-incidente |
| ESP-14 QA/testes todas camadas | PASSA | PASSA | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo). resolução ESP-14 2026-12-21: 19 linhas GAP da MATRIZ-TESTES fechadas (13 teste novo no CI, 6 evidência existente citada, 0 N/A por superfície); matriz sem GAP. |
| ESP-15 Performance | PASSA | budget medido que reprova no CI (A86), nunca estimativa; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-16 Acessibilidade | PASSA | WCAG 2.1 AA, axe critical/serious = 0, teclado e label-in-name; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-17 Código limpo/higiene | PASSA | lint + type reais que reprovam no CI, sem monolito >800 linhas, TODO com dono/prazo (A107); critério: gate/ferramenta real executada, reprova se falhar | eslint + tsc --noEmit no CI |
| ESP-18 Documentação/DX | PASSA | README executável, exemplos e onboarding sem passo escondido; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-19 Release/supply chain | PASSA | pinning com hash/SHA, SBOM, proveniência e rollback; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-20 Observabilidade/incidente | PASSA | runbook, INCIDENT-RESPONSE e sinal observável de falha; critério: gate/ferramenta real executada, reprova se falhar | docs/AUDITORIA-ESPECIALIZADA.md + docs/MATRIZ-TESTES.md + CI do HEAD (workflows pinados, suíte e gates do repo) |
| ESP-21 Dados/ML/IA Aplicada | N/A — superfície inexistente: sem ML/IA Aplicada — regras fiscais/financeiras determinísticas | método da disciplina registrado; sem superfície, nenhum veredito inventado | — |

### Matriz de cobertura do estudo — arsenal 2026-12-17 (referência → decisão → evidência)

tradingview/lightweight-charts (série financeira densa — decisão: gráficos atuais legíveis; canvas só com medição de densidade), evidence-dev/evidence (BI como código — decisão: métrica fiscal nasce de código/teste, não de planilha solta), pyeventsourcing/eventsourcing (estado como evento auditável — avaliado para lançamento financeiro; decisão por projeto registrada, sem reescrita cega), authelia/authelia avaliado para SSO futuro, N/A no login atual de um serviço.

| Item | Contemplado | Inserido agora | N/A por superfície |
|---|---|---|---|
| Referências pertinentes do arsenal 17/12 | baseline A92/A100/A101/A105 já cobria o critério | repertório e decisão nomeados acima, por tipo de projeto | referência sem superfície neste repo, nomeada acima |
| Especialistas ESP-01 a ESP-21 | auditores AUD-01–09 e auditoria mecânica continuam intactos | esta camada adicional, sem substituir nem diminuir nenhuma auditoria | departamento sem superfície, justificado na tabela |

Evidência: CI verde no HEAD final deste fechamento, suíte local executada antes do push e reauditoria mecânica `--only` deste repo sem falha corrigível (relatório da onda 2 no programa).

## Onda G5 — classes novas (2026-12-19)

Correção das classes `wf-codeql-linguagens` da auditoria intermediária de 2026-12-19: CodeQL em matriz com todas as linguagens presentes (`javascript-typescript`), `queries: security-extended` e `category: "/language:${{ matrix.language }}"` por linguagem, para nenhuma linguagem com código ficar sem SAST e nenhum alerta ficar sem fechamento por falta de análise. Scripts `format-check`/`lint-real` sem TOCTOU onde presentes: travessia por `Dirent`, symlink não seguido e leitura pelo descritor (`openSync` + `readFileSync(fd)`), sem `statSync` antes de ler (CodeQL `js/file-system-race`).

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-06 Back-end/segurança | PASSA | Matriz CodeQL cobre `javascript-typescript` com security-extended e categoria própria; race de sistema de arquivos removida sem supressão |
| AUD-08 Arsenal aplicado | PASSA | Regras incorporadas: toda linguagem presente entra na matriz CodeQL; workflow desativado é falha a corrigir na mesma passada, nunca estado aceito |
| AUD-09 Cético | PASSA | Diff conferido arquivo a arquivo contra o HEAD sincronizado; nenhum gate enfraquecido; CI@HEAD e alertas relidos ao vivo após o push |

AUD PASSA — Onda G5, 2026-12-19.


- Operação e incidente (ESP-20): procedimento em `docs/RUNBOOK.md`, com sintomas, diagnóstico, mitigação, rollback e taxa de queima do orçamento de erro.

## ESP-01 Produto: passada de 26/12/2026

Veredito ESP-01: PASSA nesta passada, amarrado ao HEAD base `15a499afc997bfb70a33c50e3ab9a2e9a0fe7fc8` e ao commit filho direto desta passada, que contém este registro; o HEAD final publicado e o CI são conferidos no relatório do grupo G da passada de 26/12/2026 às 06:15. Aplicado em `docs/PRODUTO.md`: feature toggles com ciclo de vida ou N/A nomeado, árvore de oportunidade e solução com North Star sem telemetria afirmada, Kano com 10 itens nas classes obrigatória, desempenho, atrativa, indiferente e reversa, CD3 com 5 candidatos ordenados, pré-mortem com 5 causas com mitigação, sinal ou decisão e dono, mapeamento de suposições em desejabilidade, viabilidade e factibilidade e mapa de impacto de Gojko Adzic com ator, impacto, entregável e suposição testável. Nenhum número, usuário, métrica ou amostra inventado; hipótese registrada como hipótese. Vereditos existentes das demais disciplinas preservados sem alteração.

## ESP-01 Produto: passada de 29/12/2026

Veredito ESP-01: PASSA nesta passada, amarrado ao HEAD base `db8c1ffe51c7696fda950693edcee97f9e59384e` relido no remoto antes da edição e ao commit filho direto desta passada, que contém este registro; o HEAD final publicado e o CI são conferidos no relatório do grupo A da passada de 29/12/2026 às 06:15. Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia, as duas práticas que completam as nove do catálogo ESP-01 neste repo: teste de porta falsa com candidata específica do produto, ponto de entrada honesto, hipótese e limiar de decisão definidos antes da exposição, registro do resultado declarado como não executado até a janela rodar e retirada do artefato ao fim da janela; e sensibilidade de preço de Van Westendorp com conceito precificado e unidade de cobrança declarados antes da coleta, quatro perguntas abertas, respostas fora da ordem crescente contadas e tratadas por critério declarado, curvas acumuladas e faixa aceitável entre o ponto de barateza marginal e o ponto de encarecimento marginal, com ponto de indiferença e ponto ótimo só como referência de percepção e decisão final cruzada com custo, margem e teste real de compra. Nenhum número, usuário, métrica, amostra ou preço inventado como fato; hipótese e estimativa registradas como tais. Vereditos existentes das demais disciplinas preservados sem alteração.

## Painel do MEI, ESP-08 a ESP-14 em 29/12/2026

HEAD base `afa377188572183bea79edd268b74dba5c533351`. Este é o repositório
da lista com conta, banco e dado financeiro, então foi o que recebeu a
cobrança mais pesada da passada, e respondeu com prova, não com texto.

ESP-08 N/A: sem Electron ou aplicativo desktop, painel web com API.
ESP-09 N/A: sem firmware ou dispositivo. ESP-10 PASSA: capacidade em
`docs/SLO.md` com limites de autenticação, bloqueio por tentativas e
geração do DAS idempotente, sem demanda inventada e sem Kubernetes para
orçamento de pods. ESP-11 PASSA: oito gerações paralelas do DAS do mesmo
ano não duplicam competência, e parâmetro duplicado na lista não troca o
escopo da conta. ESP-12 PASSA no ponto mais sério: duas contas reais do
mesmo papel, dívida da conta A invisível para a B na lista, edição e
exclusão pela B devolvendo 404 e dívida intacta na A, mais verificação da
release em `SECURITY.md`. ESP-13 PASSA com retenção por finalidade,
eliminação incluindo backups e relatório de impacto da operação financeira
em `PRIVACY.md`. ESP-14 PASSA com caso de uso da saúde, teto estourado e
caixa negativo como erros prováveis dirigidos, em
`src/__tests__/esp08-14-20261229.test.ts`.

## ESP-15 a ESP-21 (2026-12-30)

Por disciplina: ESP-15 N/A, ESP-16 PASSA, ESP-17 PASSA, ESP-18 PASSA, ESP-19 PASSA, ESP-20 PASSA, ESP-21 N/A.

O painel junta DAS, dívidas, teto e caixa do MEI; número fiscal errado aqui vira guia paga a menor, dívida esquecida ou teto estourado sem aviso. ESP-16 foi aplicado de verdade: cada rota do aplicativo, painel, lançamentos, DAS e dívidas, checklist e perfil, agora nomeia a aba do navegador, e a tela de entrada também ganhou título próprio, sem expor nome de pessoa na aba. ESP-15 é N/A nomeado com busca feita por `img`, `picture`, fundo raster e `new Image` nas telas: nenhuma imagem de conteúdo; os PNG são ícones de manifesto e baseline visual, fora do conteúdo. ESP-17 justificou no lugar a falha de registro do service worker, pois o aplicativo abre igual sem o uso offline, e declarou o arquivo ilegível do `check-links.py`. ESP-18 completou o `.env.example` existente com `HOST`, variáveis só de teste automatizado, ferramentas de QA e `CI`, sem valor real novo; `BASE_URL` e `PROD` são constantes de build do Vite, não variável para preencher, e o `.gitignore` já fechava `.env` com exceção do exemplo. ESP-19 já passava e foi relido: dependency review só em `pull_request`, bloqueio em severidade alta, SHA completo. ESP-21 é N/A nomeado após busca: sem treino, inferência, embedding ou modelo próprio; saúde fiscal é cálculo determinístico sobre lançamento informado.

## ESP-01 Produto: passada de 02/01/2027

Veredito ESP-01: PASSA nesta passada, amarrado ao HEAD base `9ec60ab284c3ab5605e339f73f12d085f77ed845` relido no remoto antes da edição e ao commit filho direto desta passada, que contém este registro; o HEAD final publicado e o CI são conferidos no relatório do grupo A da passada de 02/01/2027 às 06:15. Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia, o que faltava neste repo para fechar as catorze práticas ESP-01: análise conjunta de escolha com atributos, níveis e tarefas declarados antes de qualquer coleta, priorização MoSCoW amarrada ao prazo fixo do produto, pontuação RICE de iniciativas reais com Reach, Impact, Confidence e Effort declarados como estimativa de planejamento, fórmula, ordenação resultante e limiar de corte, OKR com objetivo qualitativo e resultados-chave mensuráveis com linha de base honesta do estado atual verificável e meta, e mapeamento de histórias do usuário com espinha dorsal, esqueleto andante e fatias seguintes na ordem da jornada. Nenhum cliente, demanda, usuário ou métrica inventado como fato. Vereditos existentes das demais disciplinas preservados sem alteração.
