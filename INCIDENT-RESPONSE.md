# Plano de resposta a incidente — mei-no-azul (baseline A26)

Plano completo do que fazer quando uma vulnerabilidade ou incidente for
encontrado no mei-no-azul (API Fastify + front-end em `web/` + Postgres ou
SQLite + imagem Docker). O resumo de 5 pontos está em `SECURITY.md`; a
versão curta deste plano está em `docs/resposta-incidente.md`.

Última atualização: 2026-12-07 (v1.0.0).

## 1. Quem age

- **Responsável:** o mantenedor, Manoel Victor Duarte
  (victorduarterabelo@gmail.com).
- Não há equipe de plantão: o mantenedor é o primeiro (e único)
  respondente. Se ele estiver indisponível por mais de 24 h num incidente
  crítico, a Pôti (agente) executa a contenção descrita abaixo e registra
  tudo para revisão dele.
- **Quem pode reportar:** qualquer usuário, pelo canal descrito em
  `SECURITY.md`. O reporte é tratado como confidencial até a correção.

## 2. Classificação

| Severidade | Exemplos |
|---|---|
| Crítica — dado exposto, acesso não autorizado, execução remota de código, segredo vazado | Credencial ou `SESSION_SECRET` vazada; leitura de dado de outro MEI (IDOR); bypass de autenticação; RCE no container |
| Alta — falha que compromete conta ou integridade sem exposição em massa | CSRF burlado; enumeração de usuários; falha no bloqueio de força bruta; dependência com CVE HIGH/CRITICAL explorável |
| Média/baixa — impacto limitado ou teórico | CVE sem correção no pacote do SO (ver exceção E7 no `THREAT-MODEL.md`); erro que vaza detalhe interno sem dado pessoal; alerta de dependência de desenvolvimento |

## 3. Como conter

| Situação | Contenção imediata |
|---|---|
| Segredo vazado (`SESSION_SECRET`, senha do banco, token) | Girar o segredo no ambiente; invalidar **todas** as sessões (`sessions.revoked = true` para todos os usuários); reiniciar o app; verificar o `audit_log` por uso indevido |
| Conta comprometida | Revogar as sessões do usuário; forçar troca de senha; verificar o `audit_log` do usuário; avisar o usuário pelo e-mail cadastrado |
| Vulnerabilidade no código (API ou front-end) | Corrigir, rodar a suíte completa + teste adversário (`docs/teste-adversario.md`), publicar a correção; se não houver correção imediata, desabilitar a rota ou funcionalidade afetada |
| Banco comprometido (Postgres ou SQLite) | Isolar o banco (remover o acesso de rede); restaurar do backup; trocar as credenciais; verificar o `audit_log` e os lançamentos alterados |
| Dependência vulnerável | Atualizar para a versão corrigida; se não houver correção, avaliar remover ou substituir a dependência; registrar exceção com prazo no `THREAT-MODEL.md` |
| Imagem Docker com CVE | Rebuild com `apt upgrade` (corrige o que tem fix); o que não tem fix no Debian vai para o `.trivyignore` com prazo, como exceção formal E7 |
| Container ou host comprometido | Parar o container; preservar os logs antes de destruir qualquer evidência; subir imagem limpa a partir do lockfile commitado; girar todos os segredos |

## 4. Prazos

- **Crítica:** conter em até **24 h** após a confirmação.
- **Alta:** corrigir em até **7 dias**.
- **Média/baixa:** corrigir em até **30 dias** (ou registrar exceção com
  prazo, como as E1–E7 do `THREAT-MODEL.md`).

## 5. Como comunicar

- **Usuário afetado (se houver dado afetado):** aviso pelo e-mail
  cadastrado, com o que aconteceu, o que foi feito e o que ele deve fazer
  (ex.: trocar a senha).
- **Público:** se a vulnerabilidade for em código aberto, o aviso vai no
  `SECURITY.md`/`CHANGELOG` após a correção (nunca antes — não se divulga
  falha sem correção).
- **Sem dado afetado:** não há comunicação externa; o registro interno
  basta.
- **LGPD:** se o incidente envolver dado pessoal, avaliar a comunicação à
  ANPD e aos titulares conforme os arts. 48 e 41 da LGPD — decisão do
  mantenedor, registrada no post-mortem.

## 6. Como registrar

- Post-mortem curto no `THREAT-MODEL.md` (nova entrada em §7 ou
  atualização da exceção): o que aconteceu, causa raiz, o que mudou
  (código, processo, exceção).
- Preservar evidências antes de corrigir: logs relevantes, `audit_log`,
  versão afetada (commit e imagem), relatório do scanner (Trivy, Semgrep
  ou Dependabot).
- Nunca apagar log ou trilha de auditoria para "limpar" o incidente: o
  `audit_log` é só de acréscimo por desenho.
