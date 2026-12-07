/**
 * Jobs agendados (node-cron).
 *
 * Diariamente às 07:00: limpa sessões expiradas/revogadas. A marcação de
 * DAS em atraso é feita na leitura (GET /v1/health e GET /v1/das), para
 * nunca depender do job para a correção do painel.
 *
 * Nenhum job envia dado para fora nem acessa serviço externo.
 */

import cron from 'node-cron';
import type { Store } from './store.js';

export function startJobs(store: Store): void {
  cron.schedule('0 7 * * *', async () => {
    try {
      const removed = await store.deleteExpiredSessions();
      // Log operacional, sem dado pessoal.
      console.log(`[jobs] limpeza diária de sessões: ${removed} removida(s).`);
    } catch (error) {
      console.error('[jobs] falha na limpeza de sessões.', error instanceof Error ? error.message : error);
    }
  });
}
