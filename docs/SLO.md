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
