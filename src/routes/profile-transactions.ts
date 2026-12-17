/**
 * Rotas de perfil do MEI e lançamentos (extraídas de server.ts,
 * auditoria quíntupla 17/12/2026). Comportamento idêntico.
 */
import type { FastifyInstance } from 'fastify';
import { createHash, randomUUID } from 'node:crypto';
import { csvImportSchema, idParamSchema, profileSchema, transactionQuerySchema, transactionSchema } from '../schemas.js';
import { parseTransactionsCsv } from '../services/csv.js';
import { errorBody, isAuthed, parseBody, parseParams, parseQuery, type AppContext } from '../http-helpers.js';

export function registerProfileTransactionRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { store } = ctx;
  // ---------- Perfil do MEI ----------
  app.put('/v1/profile', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(profileSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const profile = await store.upsertProfile({
      userId: request.userId,
      businessName: parsed.data.businessName,
      cnpj: parsed.data.cnpj ?? null,
      activityType: parsed.data.activityType,
      dasValueCents: parsed.data.dasValueCents,
      simplesCeilingCents: parsed.data.simplesCeilingCents,
      openedOn: parsed.data.openedOn ?? null,
    });
    await store.audit({ userId: request.userId, action: 'update-profile', resource: 'mei_profile' });
    void reply.send(profile);
  });

  // ---------- Lançamentos ----------
  app.get('/v1/transactions', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseQuery(transactionQuerySchema, request.query);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const [items, total] = await Promise.all([
      store.listTransactions(request.userId, parsed.data),
      store.countTransactions(request.userId, parsed.data),
    ]);
    void reply.send({ items, total });
  });

  app.post('/v1/transactions', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(transactionSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const item = await store.createTransaction({
      id: randomUUID(),
      userId: request.userId,
      kind: parsed.data.kind,
      description: parsed.data.description,
      category: parsed.data.category,
      amountCents: parsed.data.amountCents,
      occurredOn: parsed.data.occurredOn,
    });
    await store.audit({ userId: request.userId, action: 'create-transaction', resource: 'transaction', resourceId: item.id });
    void reply.status(201).send(item);
  });

  app.put('/v1/transactions/:id', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const params = parseParams(idParamSchema, request.params);
    if (!params.ok) {
      void reply.status(params.reply.status).send(params.reply.body);
      return;
    }
    const parsed = parseBody(transactionSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const updated = await store.updateTransaction(request.userId, params.data.id, {
      kind: parsed.data.kind,
      description: parsed.data.description,
      category: parsed.data.category,
      amountCents: parsed.data.amountCents,
      occurredOn: parsed.data.occurredOn,
    });
    if (!updated) {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Lançamento não encontrado.'));
      return;
    }
    await store.audit({ userId: request.userId, action: 'update-transaction', resource: 'transaction', resourceId: updated.id });
    void reply.send(updated);
  });

  app.delete('/v1/transactions/:id', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const params = parseParams(idParamSchema, request.params);
    if (!params.ok) {
      void reply.status(params.reply.status).send(params.reply.body);
      return;
    }
    const deleted = await store.deleteTransaction(request.userId, params.data.id);
    if (!deleted) {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Lançamento não encontrado.'));
      return;
    }
    await store.audit({ userId: request.userId, action: 'delete-transaction', resource: 'transaction', resourceId: params.data.id });
    void reply.send({ ok: true });
  });

  app.post('/v1/transactions/import', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(csvImportSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const result = parseTransactionsCsv(parsed.data.csv);
    // Id determinístico por usuário+linha+posição (auditoria 12/12):
    // reenviar o mesmo CSV é idempotente, sem duplicar lançamentos.
    const inputs = result.rows.map((row, index) => ({
      id: createHash('sha256')
        .update([request.userId, row.kind, row.description, row.category, String(row.amountCents), row.occurredOn, String(index)].join('|'))
        .digest('hex')
        .slice(0, 36),
      userId: request.userId,
      kind: row.kind,
      description: row.description,
      category: row.category,
      amountCents: row.amountCents,
      occurredOn: row.occurredOn,
    }));
    const imported = await store.createTransactionsBatch(inputs);
    await store.audit({ userId: request.userId, action: 'import-transactions', resource: 'transaction' });
    void reply.send({ imported, skipped: result.errors.length, errors: result.errors });
  });

}
