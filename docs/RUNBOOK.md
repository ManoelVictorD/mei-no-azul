# Runbook de operação: MEI no Azul

Superfície: API Fastify com front-end em `web/`, Postgres no Compose ou SQLite local, imagem Docker na porta 3000. Saúde em `GET /health` e `GET /v1/health`. Sem Pages: quem opera sobe a propria instância com `DATABASE_URL` definida no ambiente.

Este runbook é o procedimento de incidente deste projeto (ESP-20,
observabilidade e incidente), derivado do README, dos workflows, de
`docs/SLO.md`, de `docs/ROLLBACK.md` e da resposta a incidente do
próprio repositório. O objetivo de disponibilidade e o orçamento de
erro estão em `docs/SLO.md`. Canário A49: nunca acessar.

## Sintomas e primeiros sinais

- API fora do ar ou `/health` sem responder, com o front-end sem dados.
- DAS, dívida ou faturamento calculados errados para um caso conhecido.
- Login recusando usuário válido, sessão caindo ou seed de demonstração ligado fora do ambiente local.

## Onde olhar: logs, métricas e health

- Saúde: `GET /health` mostra status, versão e tipo de banco; logs do serviço e do Compose (`docker compose ps` e `docker compose logs`).
- Actions: `ci.yml`, `atualiza-dados.yml` semanal, `fuzz.yml` e `secret-scan.yml`.
- Local: `npm test` (SQLite), `npm run test:pg` (Postgres), `npm run dev` e `npm run dev:web` em http://localhost:5173.
- Alerta nunca fecha por silêncio: só fecha com a recuperação
  verificada ao vivo, do mesmo jeito que quem usa veria.

## Diagnóstico passo a passo

1. Confira `/health` e o estado do banco antes de reiniciar qualquer coisa.
2. Reproduza o cálculo com um caso conhecido e isole regra, dado ou fuso nos testes em `src/__tests__/`.
3. Se o login falha, confira sessão e bloqueio por conta sem apagar dado do usuário.
4. Registre versão, tipo de banco, rota e sintoma exato, sem segredo no registro.

## Mitigação

- Instância quebrada: volte a imagem ou o commit para a última versão boa, mantendo o volume do banco intacto.
- Cálculo errado já servido: corrija, adicione regressão e registre no `CHANGELOG.md` o período afetado.
- Seed de demonstração é só local com `SEED_DEMO=true`; em produção deve ficar desligado.
- Contenha antes de corrigir a causa: serviço de pé com a última
  versão boa vale mais que diagnóstico rápido com o serviço fora.

## Rollback

O procedimento completo está em `docs/ROLLBACK.md`. Resumo de
incidente: identifique a última release ou tag boa, restaure o
artefato dela sem tocar dado de usuário, verifique a superfície ao
vivo e a suíte verde, e só entao investigue a versão quebrada fora
do ar. Rollback não é correção: a causa volta como item rastreado
com teste de regressão antes de republicar.

## Alerta por taxa de queima do orçamento de erro

O orçamento de erro mensal é o de `docs/SLO.md`. Taxa de queima de
14,4x em janela de 1 h com confirmação de 5 min é página imediata:
o orçamento do mês acaba em cerca de 2 dias nesse ritmo. Taxa de
6x em janela de 6 h com confirmação de 30 min é alerta no mesmo
dia: o orçamento acaba em cerca de 5 dias. Queima lenta abaixo
disso entra como item rastreado com dono e prazo, nunca como ruído
ignorado.

## Escalação

Mantenedor Manoel Victor Duarte, único respondente, sem equipe de plantão. Segurança pelo contato em `SECURITY.md`, resposta em até 5 dias úteis; nunca issue pública com detalhe explorável.

## Pós-incidente

Registre linha do tempo, causa raiz, impacto e a correção com teste
de regressão que reprova sem ela. Atualize `CHANGELOG.md` quando o
comportamento publicado mudou e este runbook quando o procedimento
aprendido for diferente do escrito. Feche só com a recuperação
verificada ao vivo e a suíte verde no HEAD final.
