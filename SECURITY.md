# Política de Segurança — mei-no-azul

## Como reportar uma vulnerabilidade

Encontrou uma falha de segurança? **Não abra uma issue pública.** Escreva para:

- **E-mail:** victorduarterabelo@gmail.com
- **Assunto:** `[mei-no-azul] Vulnerabilidade — <resumo curto>`

Inclua: o que acontece, como reproduzir (passo a passo), o impacto que você avalia e, se houver, uma sugestão de correção. Responderemos em até **5 dias úteis** e corrigiremos falhas críticas (P0) em até **24 h** após a confirmação.

## O que o projeto faz com os seus dados

- **Dados coletados:** nome, e-mail, dados do MEI (nome do negócio, CNPJ opcional, atividade, valor do DAS, teto) e os lançamentos, guias de DAS, dívidas e itens de checklist que você registra. Nada mais.
- **Onde ficam:** no banco do seu próprio servidor (Postgres em produção; SQLite na demonstração local). Nada é enviado a terceiros — não há analytics, não há telemetria, não há CDN de terceiros (fontes são empacotadas no build).
- **Senhas:** hash argon2id com salt. Nunca em texto claro, nunca em log.
- **Sessões:** token aleatório de 256 bits (só o SHA-256 fica no banco), cookie `HttpOnly` + `Secure` (produção) + `SameSite=Lax`, expiração de 1 h.
- **Trilha de auditoria:** ações relevantes (login, perfil, lançamentos, DAS, dívidas, checklist) são registradas em `audit_log`, só de acréscimo — ninguém edita nem apaga.
- **Seus direitos (LGPD):** você pode pedir a exportação ou a exclusão dos seus dados a qualquer momento, pelo e-mail acima.

## Práticas de segurança do projeto

- Validação de entrada com Zod em toda rota; queries parametrizadas (nunca concatenação); isolamento por `user_id` em toda query.
- CSRF double-submit em toda mutação autenticada; rate limit global e no login; bloqueio progressivo por conta.
- Headers de segurança (CSP restritiva, HSTS, `nosniff`, `frame-ancestors 'none'`) via Helmet.
- CI bloqueante: Gitleaks, `npm audit` (HIGH/CRITICAL), Semgrep SAST com SARIF, Trivy na imagem Docker, dependency review em PRs. Actions fixadas por SHA.
- Dependabot alerts + security updates e secret scanning + push protection habilitados no repositório.

## O que o projeto NÃO faz

- Não consulta os portais do governo (Portal do Simples Nacional / e-CAC exigem login gov.br e não oferecem API pública). Os valores exibidos vêm do que você informa ou importa.
- Não dá consultoria tributária nem contábil. Em caso de dúvida sobre desenquadramento, parcelamento ou valores, fale com o seu contador.

## Resposta a incidente (resumo)

1. **Quem age:** o mantenedor (Manoel Victor Duarte).
2. **Conter:** revogar sessões afetadas, corrigir a falha, girar segredos se houver vazamento.
3. **Prazo:** P0 em até 24 h; demais conforme a severidade.
4. **Comunicar:** usuários afetados são avisados pelo e-mail cadastrado, quando houver dado afetado.
5. **Registrar:** post-mortem curto no `THREAT-MODEL.md` (o que aconteceu, o que mudou).

## Verificar a versão antes de confiar no painel (29/12/2026, SSDF PS.2)

Release por tag SemVer com `sbom.spdx.json` atestado pelo workflow de
release. Quem implanta uma instância confere:
`gh attestation verify sbom.spdx.json --repo ManoelVictorD/mei-no-azul`.
Sem atestação válida, não suba instância com dado financeiro de ninguém.
Revisão do processo de assinatura a cada rotação, incluindo permissões do
workflow e a ausência de segredo no artefato publicado.
