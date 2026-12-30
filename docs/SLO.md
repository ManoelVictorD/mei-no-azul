# SLO e recuperação — MEI no Azul — Saúde financeira e fiscal do MEI em um lugar só

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Capacidade do painel com conta (29/12/2026, A190 e A192)

Capacidade declarada sem inventar demanda: limite global de requisições e
limites por rota de autenticação já configurados (registro e login com teto
por janela de 15 minutos), bloqueio de conta após tentativas repetidas,
sessão de 1 hora e banco SQLite local ou Postgres conforme a implantação,
com geração do DAS idempotente por competência provada sob chamadas
paralelas em 29/12/2026, sem duplicar mês. Saturação nas rotas de
autenticação devolve 429 antes de custar hash de senha em rajada. Perda da
instância única interrompe o painel sem corromper o banco, e margem para
pico exige medir demanda real da instância antes de prometer réplica, pois
não há telemetria de uso coletada para adivinhar. Não há manifesto
Kubernetes no repositório, buscado em 29/12/2026: PodDisruptionBudget é N/A
por superfície inexistente até existir carga replicada.

## Quando chamar uma pessoa (ESP-20, 2026-12-30)

Chamar uma pessoa neste produto pede urgência, ação possível e impacto visível ao mesmo tempo. Urgência é DAS, vencimento, teto ou saldo sendo mostrado errado perto de data que gera multa, desenquadramento ou dívida ativa. Ação possível é quem atender poder corrigir o cálculo, bloquear a tela enganosa ou avisar os MEIs afetados antes do pagamento errado. Impacto visível é o usuário vendo número fiscal falso e decidindo pagar, não pagar ou faturar com base nele. Importação lenta, ícone de manifesto trocado e divergência de captura não chamam ninguém sozinhos; entram na fila registrada, porque não mudam a obrigação que o MEI enxerga.
