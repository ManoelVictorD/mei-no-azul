# Plano de resposta a incidente — mei-no-azul (baseline A26)

Documento curto com o que fazer quando uma vulnerabilidade ou incidente for
encontrado. O resumo de 5 pontos também está em `SECURITY.md`.

## 1. Quem age

- **Responsável:** o mantenedor, Manoel Victor Duarte (victorduarterabelo@gmail.com).
- Não há equipe de plantão: o mantenedor é o primeiro (e único) respondente.
  Se ele estiver indisponível por mais de 24 h num P0, a Pôti (agente) executa
  a contenção descrita abaixo e registra tudo para revisão dele.

## 2. Como conter

| Situação | Contenção imediata |
|---|---|
| Segredo vazado (SESSION_SECRET, senha do banco, token) | Girar o segredo no ambiente; invalidar todas as sessões (`sessions.revoked = true` para todos os usuários); reiniciar o app |
| Conta comprometida | Revogar as sessões do usuário; forçar troca de senha; verificar o `audit_log` do usuário |
| Vulnerabilidade no código | Corrigir, rodar a suíte completa + teste adversário (`docs/teste-adversario.md`), publicar a correção |
| Banco comprometido | Isolar o banco (remover o acesso de rede); restaurar do backup; trocar as credenciais |
| Dependência vulnerável | Atualizar para a versão corrigida; se não houver fix, avaliar remover/substituir a dependência; registrar exceção com prazo |

## 3. Prazos

- **P0 (crítico — dado exposto, acesso não autorizado, RCE):** conter em até **24 h** após a confirmação.
- **P1 (alto):** corrigir em até **7 dias**.
- **P2 (médio/baixo):** corrigir em até **30 dias** (ou registrar exceção com prazo, como as E1–E7 do `THREAT-MODEL.md`).

## 4. Como comunicar

- **Usuário afetado (se houver dado afetado):** aviso pelo e-mail cadastrado, com o que aconteceu, o que foi feito e o que ele deve fazer (ex.: trocar a senha).
- **Público:** se a vulnerabilidade for em código aberto, o aviso vai no `SECURITY.md`/`CHANGELOG` após a correção (nunca antes — não se divulga falha sem correção).
- **Sem dado afetado:** não há comunicação externa; o registro interno basta.

## 5. Como registrar

- Post-mortem curto no `THREAT-MODEL.md` (nova entrada em §7 ou atualização da exceção): o que aconteceu, causa raiz, o que mudou (código, processo, exceção).
- Se o incidente envolver dado pessoal (LGPD): avaliar a comunicação à ANPD e aos titulares conforme os arts. 48 e 41 da LGPD — decisão do mantenedor, registrada no post-mortem.
