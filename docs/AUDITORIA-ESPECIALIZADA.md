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
