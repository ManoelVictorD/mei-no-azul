/**
 * Rotas de DAS, dívidas, painel de saúde, checklist e auditoria
 * (extraídas de server.ts, auditoria quíntupla 17/12/2026).
 * Comportamento idêntico.
 */
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import {
  checklistSchema, dasGenerateSchema, dasPaySchema, debtSchema,
  healthQuerySchema, idParamSchema,
} from '../schemas.js';
import { calcularSaude, type HealthInput } from '../services/health.js';
import { CHECKLIST_PADRAO } from '../constants.js';
import { dueDateForCompetencia, errorBody, isAuthed, monthLabel, parseBody, parseParams, parseQuery, type AppContext } from '../http-helpers.js';

export function registerFinanceRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { store } = ctx;
  // ---------- DAS ----------
  app.get('/v1/das', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseQuery(healthQuerySchema, request.query);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const year = parsed.data.year ?? new Date().getFullYear();
    const today = new Date().toISOString().slice(0, 10);
    await store.markDasOverdue(request.userId, today);
    const items = await store.listDas(request.userId, year);
    void reply.send({ items, year });
  });

  app.post('/v1/das/generate', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(dasGenerateSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const profile = await store.getProfile(request.userId);
    if (!profile) {
      void reply.status(422).send(errorBody('PROFILE_REQUIRED', 'Complete o perfil do MEI antes de gerar o DAS do ano.'));
      return;
    }
    const items = [];
    for (let m = 1; m <= 12; m++) {
      const competencia = `${parsed.data.year}-${String(m).padStart(2, '0')}`;
      const item = await store.upsertDas({
        id: randomUUID(),
        userId: request.userId,
        competencia,
        amountCents: profile.das_value_cents,
        dueOn: dueDateForCompetencia(competencia),
      });
      items.push(item);
    }
    await store.audit({ userId: request.userId, action: 'generate-das', resource: 'das' });
    void reply.status(201).send({ items });
  });

  app.post('/v1/das/:id/pay', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const params = parseParams(idParamSchema, request.params);
    if (!params.ok) {
      void reply.status(params.reply.status).send(params.reply.body);
      return;
    }
    const parsed = parseBody(dasPaySchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const paid = await store.markDasPaid(request.userId, params.data.id, parsed.data.paidOn);
    if (!paid) {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Guia do DAS não encontrada.'));
      return;
    }
    await store.audit({ userId: request.userId, action: 'pay-das', resource: 'das', resourceId: paid.id });
    void reply.send(paid);
  });

  // ---------- Dívidas ----------
  app.get('/v1/debts', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const items = await store.listDebts(request.userId);
    void reply.send({ items });
  });

  app.post('/v1/debts', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(debtSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const item = await store.createDebt({
      id: randomUUID(),
      userId: request.userId,
      origin: parsed.data.origin,
      description: parsed.data.description,
      amountCents: parsed.data.amountCents,
      dueOn: parsed.data.dueOn,
      status: parsed.data.status,
    });
    await store.audit({ userId: request.userId, action: 'create-debt', resource: 'debt', resourceId: item.id });
    void reply.status(201).send(item);
  });

  app.put('/v1/debts/:id', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const params = parseParams(idParamSchema, request.params);
    if (!params.ok) {
      void reply.status(params.reply.status).send(params.reply.body);
      return;
    }
    const parsed = parseBody(debtSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const updated = await store.updateDebt(request.userId, params.data.id, {
      origin: parsed.data.origin,
      description: parsed.data.description,
      amountCents: parsed.data.amountCents,
      dueOn: parsed.data.dueOn,
      status: parsed.data.status,
    });
    if (!updated) {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Dívida não encontrada.'));
      return;
    }
    await store.audit({ userId: request.userId, action: 'update-debt', resource: 'debt', resourceId: updated.id });
    void reply.send(updated);
  });

  app.delete('/v1/debts/:id', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const params = parseParams(idParamSchema, request.params);
    if (!params.ok) {
      void reply.status(params.reply.status).send(params.reply.body);
      return;
    }
    const deleted = await store.deleteDebt(request.userId, params.data.id);
    if (!deleted) {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Dívida não encontrada.'));
      return;
    }
    await store.audit({ userId: request.userId, action: 'delete-debt', resource: 'debt', resourceId: params.data.id });
    void reply.send({ ok: true });
  });

  // ---------- Painel de saúde ----------
  app.get('/v1/health', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseQuery(healthQuerySchema, request.query);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const now = new Date();
    const year = parsed.data.year ?? now.getFullYear();
    const month = parsed.data.month ?? now.getMonth() + 1;
    const profile = await store.getProfile(request.userId);
    if (!profile) {
      void reply.send({ profile: null, health: null, series: [], month: `${year}-${String(month).padStart(2, '0')}` });
      return;
    }
    const today = now.toISOString().slice(0, 10);
    await store.markDasOverdue(request.userId, today);
    const [dasRows, debts, monthly, faturamentoAno] = await Promise.all([
      store.listDas(request.userId, year),
      store.listDebts(request.userId),
      store.sumTransactionsByMonth(request.userId, year),
      store.sumRevenueYear(request.userId, year),
    ]);
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const monthRow = monthly.find((m) => m.month === monthKey) ?? { month: monthKey, receitas: 0, despesas: 0 };
    const dividasAbertas = debts
      .filter((d) => ['aberta', 'parcelada', 'vencida'].includes(d.status))
      .reduce((s, d) => s + d.amount_cents, 0);
    const dividasVencidas = debts
      .filter((d) => d.status === 'vencida' || (d.status !== 'quitada' && d.due_on < today))
      .reduce((s, d) => s + d.amount_cents, 0);

    const healthInput: HealthInput = {
      hoje: now,
      dasDoAno: dasRows.map((d) => ({ competencia: d.competencia, status: d.status, dueOn: d.due_on, amountCents: d.amount_cents })),
      dividasAbertasCents: dividasAbertas,
      dividasVencidasCents: dividasVencidas,
      dividasMesAnteriorCents: null,
      faturamentoAnoCents: faturamentoAno,
      tetoCents: profile.simples_ceiling_cents,
      receitasMesCents: monthRow.receitas,
      despesasMesCents: monthRow.despesas,
      mesReferencia: monthKey,
    };
    const health = calcularSaude(healthInput);

    // Série mensal para o gráfico: receitas, despesas e faturamento acumulado.
    let acumulado = 0;
    const series = Array.from({ length: 12 }, (_, i) => {
      const key = `${year}-${String(i + 1).padStart(2, '0')}`;
      const row = monthly.find((m) => m.month === key) ?? { month: key, receitas: 0, despesas: 0 };
      acumulado += row.receitas;
      return {
        month: key,
        label: monthLabel(key),
        receitas: row.receitas,
        despesas: row.despesas,
        faturamentoAcumulado: acumulado,
        teto: profile.simples_ceiling_cents,
      };
    });

    void reply.send({ profile, health, series, month: monthKey });
  });

  // ---------- Checklist de regularização ----------
  app.get('/v1/checklist', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const saved = await store.getChecklist(request.userId);
    const byKey = new Map(saved.map((s) => [s.item_key, s]));
    const items = CHECKLIST_PADRAO.map((def) => {
      const s = byKey.get(def.key);
      return { key: def.key, label: def.label, done: s ? s.done === 1 : false, doneAt: s?.done_at ?? null };
    });
    void reply.send({ items, done: items.filter((i) => i.done).length, total: items.length });
  });

  app.put('/v1/checklist', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(checklistSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const def = CHECKLIST_PADRAO.find((d) => d.key === parsed.data.itemKey);
    if (!def) {
      void reply.status(422).send(errorBody('VALIDATION_ERROR', 'Item de checklist desconhecido.'));
      return;
    }
    const item = await store.setChecklistItem(request.userId, def.key, parsed.data.label, parsed.data.done);
    await store.audit({ userId: request.userId, action: 'update-checklist', resource: 'checklist', resourceId: def.key });
    void reply.send({ key: item.item_key, label: item.label, done: item.done === 1, doneAt: item.done_at });
  });

  // ---------- Auditoria (só os próprios registros) ----------
  app.get('/v1/audit', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const items = await store.listAudit(request.userId, 50);
    void reply.send({ items });
  });

}
