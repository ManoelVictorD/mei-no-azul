/**
 * mei-no-azul — servidor Fastify.
 *
 * Rotas:
 *  GET  /health
 *  GET  /v1/demo-available
 *  POST /v1/auth/register | POST /v1/auth/login | POST /v1/auth/demo-login
 *  POST /v1/auth/logout | POST /v1/auth/change-password | GET /v1/me
 *  GET/PUT /v1/profile
 *  GET/POST /v1/transactions | GET/PUT/DELETE /v1/transactions/:id
 *  POST /v1/transactions/import
 *  GET  /v1/das | POST /v1/das/generate | POST /v1/das/:id/pay
 *  GET/POST /v1/debts | PUT/DELETE /v1/debts/:id
 *  GET  /v1/health | GET /v1/checklist | PUT /v1/checklist
 *  GET  /v1/audit
 *
 * Segurança: sessão por cookie HttpOnly + CSRF double-submit em toda
 * mutação autenticada; rate limit global + bloqueio por conta no login;
 * validação Zod em toda entrada; erros genéricos (nunca stack trace);
 * logs sem dado pessoal (sem e-mail, sem corpo de requisição).
 */

import Fastify, { type FastifyError, type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import fastifyHelmet from '@fastify/helmet';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { AppConfig } from './config.js';
import type { Store } from './store.js';
import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  checkLoginGate,
  checkPasswordLeaked,
  hashPassword,
  hashToken,
  newCsrfToken,
  newSessionExpiry,
  newSessionToken,
  recordFailedLogin,
  shouldRenewSession,
  tokensEqual,
  verifyPassword,
} from './auth.js';
import {
  changePasswordSchema,
  checklistSchema,
  csvImportSchema,
  dasGenerateSchema,
  dasPaySchema,
  debtSchema,
  healthQuerySchema,
  idParamSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  transactionQuerySchema,
  transactionSchema,
} from './schemas.js';
import { parseTransactionsCsv } from './services/csv.js';
import { calcularSaude, type HealthInput } from './services/health.js';
import { ACTIVITY_LABELS, CHECKLIST_PADRAO, DAS_2026_CENTS, DAS_DUE_DAY, SIMPLES_CEILING_CENTS_2026 } from './constants.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface AppContext {
  config: AppConfig;
  store: Store;
}

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string;
    userName?: string;
    userEmail?: string;
    sessionId?: string;
  }
}

interface AuthedRequest extends FastifyRequest {
  userId: string;
  userName: string;
  userEmail: string;
  sessionId: string;
}

function isAuthed(req: FastifyRequest): req is AuthedRequest {
  return typeof req.userId === 'string';
}

function errorBody(code: string, message: string): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

function zodIssues(error: z.ZodError): Array<{ campo: string; mensagem: string }> {
  return error.issues.map((issue) => ({
    campo: issue.path.join('.') || '(corpo)',
    mensagem: issue.message,
  }));
}

function parseBody<T>(schema: z.ZodType<T>, body: unknown): { ok: true; data: T } | { ok: false; reply: { status: number; body: unknown } } {
  const result = schema.safeParse(body);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    reply: {
      status: 422,
      body: { error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details: zodIssues(result.error) } },
    },
  };
}

function parseQuery<T>(schema: z.ZodType<T>, query: unknown): { ok: true; data: T } | { ok: false; reply: { status: number; body: unknown } } {
  const result = schema.safeParse(query);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    reply: { status: 422, body: errorBody('VALIDATION_ERROR', 'Parâmetros inválidos.') },
  };
}

function parseParams(schema: z.ZodType<{ id: string }>, params: unknown): { ok: true; data: { id: string } } | { ok: false; reply: { status: number; body: unknown } } {
  const result = schema.safeParse(params);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, reply: { status: 422, body: errorBody('VALIDATION_ERROR', 'Parâmetros inválidos.') } };
}

function setSessionCookies(reply: FastifyReply, config: AppConfig, token: string, csrf: string): void {
  const secure = config.nodeEnv === 'production';
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
  reply.setCookie(CSRF_COOKIE, csrf, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
}

function clearSessionCookies(reply: FastifyReply, config: AppConfig): void {
  const secure = config.nodeEnv === 'production';
  reply.clearCookie(SESSION_COOKIE, { httpOnly: true, secure, sameSite: 'lax', path: '/' });
  reply.clearCookie(CSRF_COOKIE, { secure, sameSite: 'lax', path: '/' });
}

function monthLabel(competencia: string): string {
  const [y, m] = competencia.split('-');
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${meses[Number(m) - 1]}/${y}`;
}

function dueDateForCompetencia(competencia: string): string {
  const [y, m] = competencia.split('-').map(Number);
  // Vencimento: dia 20 do mês seguinte à competência.
  const next = new Date(Date.UTC(y, (m ?? 1), DAS_DUE_DAY));
  return next.toISOString().slice(0, 10);
}

export function buildApp(ctx: AppContext, opts: { logger?: boolean } = {}): FastifyInstance {
  const { config, store } = ctx;
  const app = Fastify({
    logger: opts.logger === true ? { level: 'info', redact: ['req.headers.cookie', 'req.headers.authorization'] } : false,
    bodyLimit: 1024 * 1024, // 1 MB
    connectionTimeout: 30000,
    trustProxy: false,
  });

  app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'", 'data:'], // Fontsource embute woff2 data: (auditoria 17/12)
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: true,
    referrerPolicy: { policy: 'no-referrer' },
  });
  app.register(fastifyCookie);
  app.register(fastifyRateLimit, { max: 300, timeWindow: '1 minute' });

  // ---------- Tratamento de erro global: nunca vazar detalhe interno ----------
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const status = error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
    if (status >= 500) {
      request.log?.error({ err: error, requestId: request.id }, 'Erro interno.');
    }
    if (status === 400) {
      void reply.status(400).send(errorBody('BAD_REQUEST', 'Requisição inválida.'));
      return;
    }
    if (status === 429) {
      void reply.status(429).send(errorBody('RATE_LIMITED', 'Muitas requisições. Aguarde e tente de novo.'));
      return;
    }
    void reply.status(status).send(errorBody(status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR', 'Não foi possível processar a requisição.'));
  });

  // ---------- Autenticação: resolve a sessão em toda rota /v1/* ----------
  app.addHook('onRequest', async (request, reply) => {
    const url = request.url;
    if (!url.startsWith('/v1/')) return;
    if (url.startsWith('/v1/auth/login') || url.startsWith('/v1/auth/register') || url.startsWith('/v1/auth/demo-login') || url.startsWith('/v1/demo-available')) {
      return;
    }
    const token = request.cookies[SESSION_COOKIE];
    const sondaSessao = url.startsWith('/v1/session');
    if (!token) {
      if (!sondaSessao) {
        void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      }
      return;
    }
    const session = await store.findSessionByTokenHash(hashToken(token));
    if (!session || session.revoked === 1 || new Date(session.expires_at).getTime() <= Date.now()) {
      clearSessionCookies(reply, config);
      if (!sondaSessao) {
        void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      }
      return;
    }
    const user = await store.findUserById(session.user_id);
    if (!user) {
      clearSessionCookies(reply, config);
      if (!sondaSessao) {
        void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      }
      return;
    }
    request.userId = user.id;
    request.userName = user.name;
    request.userEmail = user.email;
    request.sessionId = session.id;
    // Renovação deslizante: quando faltam menos de 30 min, estende por 1 h.
    if (shouldRenewSession(session.expires_at)) {
      const expiresAt = newSessionExpiry().toISOString();
      await store.touchSession(session.id, expiresAt);
      setSessionCookies(reply, config, token, session.csrf_token);
    }
    // CSRF double-submit em toda mutação autenticada.
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      const header = request.headers['x-csrf-token'];
      const cookie = request.cookies[CSRF_COOKIE];
      if (typeof header !== 'string' || typeof cookie !== 'string' || !tokensEqual(header, cookie) || !tokensEqual(cookie, session.csrf_token)) {
        void reply.status(403).send(errorBody('FORBIDDEN', 'Requisição recusada. Recarregue a página e tente de novo.'));
        return;
      }
    }
  });

  // ---------- Rotas públicas ----------
  app.get('/health', async () => ({ status: 'ok', version: '1.0.0', db: store.kind }));

  app.get('/v1/demo-available', async () => ({
    available: config.seedDemo && config.nodeEnv !== 'production',
  }));

  // ---------- Auth ----------
  app.post('/v1/auth/register', { config: { rateLimit: { max: 30, timeWindow: '15 minutes' } } }, async (request, reply) => {
    const parsed = parseBody(registerSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const { name, email, password } = parsed.data;
    const existing = await store.findUserByEmail(email);
    if (existing) {
      void reply.status(409).send(errorBody('EMAIL_TAKEN', 'Este e-mail já tem uma conta.'));
      return;
    }
    const leaked = await checkPasswordLeaked(password);
    if (!leaked.checked) request.log.warn('checagem HIBP indisponível no cadastro');
    if (!leaked.checked && config.nodeEnv === 'production') {
      void reply.status(503).send(errorBody('PASSWORD_CHECK_UNAVAILABLE', 'Não foi possível verificar a senha agora. Tente de novo em instantes.'));
      return;
    }
    if (leaked.leaked) {
      void reply.status(422).send(errorBody('PASSWORD_LEAKED', 'Essa senha já apareceu em vazamentos. Escolha outra senha.'));
      return;
    }
    const user = await store.createUser({
      id: randomUUID(),
      name,
      email,
      passwordHash: await hashPassword(password),
    });
    await store.audit({ userId: user.id, action: 'register', resource: 'user', resourceId: user.id });
    void reply.status(201).send({ id: user.id, name: user.name, email: user.email });
  });

  app.post(
    '/v1/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const parsed = parseBody(loginSchema, request.body);
      if (!parsed.ok) {
        void reply.status(parsed.reply.status).send(parsed.reply.body);
        return;
      }
      const { email, password } = parsed.data;
      const gate = await checkLoginGate(store, email);
      if (!gate.allowed) {
        void reply.status(429).send(errorBody('ACCOUNT_LOCKED', 'Muitas tentativas. Aguarde 15 minutos e tente de novo.'));
        return;
      }
      const user = await store.findUserByEmail(email);
      // Hash falso quando o usuário não existe: evita vazar existência por tempo.
      const dummyHash = '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
      const ok = await verifyPassword(user ? user.password_hash : dummyHash, password);
      if (!ok || !user) {
        // Só conta existente grava tentativa (auditoria 12/12): e-mail
        // inventado não faz login_attempts crescer sem teto.
        if (user) await recordFailedLogin(store, email);
        void reply.status(401).send(errorBody('INVALID_CREDENTIALS', 'E-mail ou senha inválidos.'));
        return;
      }
      await store.clearLoginAttempts(email);
      const token = newSessionToken();
      const csrf = newCsrfToken();
      await store.createSession({
        id: randomUUID(),
        userId: user.id,
        tokenHash: hashToken(token),
        csrfToken: csrf,
        expiresAt: newSessionExpiry().toISOString(),
      });
      await store.audit({ userId: user.id, action: 'login', resource: 'session' });
      setSessionCookies(reply, config, token, csrf);
      void reply.send({ id: user.id, name: user.name, email: user.email });
    },
  );

  app.post('/v1/auth/demo-login', { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (!config.seedDemo || config.nodeEnv === 'production') {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Recurso não encontrado.'));
      return;
    }
    const user = await store.findUserByEmail(config.demoEmail);
    if (!user) {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Conta de demonstração não criada. Rode npm run seed com SEED_DEMO=true.'));
      return;
    }
    const token = newSessionToken();
    const csrf = newCsrfToken();
    await store.createSession({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashToken(token),
      csrfToken: csrf,
      expiresAt: newSessionExpiry().toISOString(),
    });
    await store.audit({ userId: user.id, action: 'login', resource: 'session' });
    setSessionCookies(reply, config, token, csrf);
    void reply.send({ id: user.id, name: user.name, email: user.email });
  });

  app.post('/v1/auth/logout', async (request, reply) => {
    if (isAuthed(request)) {
      await store.revokeSession(request.sessionId);
      await store.audit({ userId: request.userId, action: 'logout', resource: 'session' });
    }
    clearSessionCookies(reply, config);
    void reply.send({ ok: true });
  });

  app.post('/v1/auth/change-password', { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const parsed = parseBody(changePasswordSchema, request.body);
    if (!parsed.ok) {
      void reply.status(parsed.reply.status).send(parsed.reply.body);
      return;
    }
    const user = await store.findUserById(request.userId);
    if (!user) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const ok = await verifyPassword(user.password_hash, parsed.data.currentPassword);
    if (!ok) {
      void reply.status(401).send(errorBody('INVALID_CREDENTIALS', 'Senha atual incorreta.'));
      return;
    }
    const leaked = await checkPasswordLeaked(parsed.data.newPassword);
    if (!leaked.checked) request.log.warn('checagem HIBP indisponível na troca de senha');
    if (!leaked.checked && config.nodeEnv === 'production') {
      void reply.status(503).send(errorBody('PASSWORD_CHECK_UNAVAILABLE', 'Não foi possível verificar a senha agora. Tente de novo em instantes.'));
      return;
    }
    if (leaked.leaked) {
      void reply.status(422).send(errorBody('PASSWORD_LEAKED', 'Essa senha já apareceu em vazamentos. Escolha outra senha.'));
      return;
    }
    await store.updateUserPassword(user.id, await hashPassword(parsed.data.newPassword));
    await store.revokeAllSessionsForUser(user.id, request.sessionId);
    await store.audit({ userId: user.id, action: 'change-password', resource: 'user', resourceId: user.id });
    void reply.send({ ok: true });
  });

  // Sonda de sessão sem 401: a tela inicial não gera erro de console
  // para visitante deslogado (auditoria especializada 17/12/2026).
  app.get('/v1/session', async (request, reply) => {
    void reply.send({ authenticated: isAuthed(request) });
  });

  app.get('/v1/me', async (request, reply) => {
    if (!isAuthed(request)) {
      void reply.status(401).send(errorBody('UNAUTHORIZED', 'Sessão expirada ou inexistente. Entre novamente.'));
      return;
    }
    const profile = await store.getProfile(request.userId);
    void reply.send({
      id: request.userId,
      name: request.userName,
      email: request.userEmail,
      profile,
      das2026: DAS_2026_CENTS,
      activityLabels: ACTIVITY_LABELS,
      simplesCeilingCents: SIMPLES_CEILING_CENTS_2026,
    });
  });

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

  // ---------- Front-end (build do React) ----------
  const webDist = join(__dirname, '..', 'web', 'dist');
  if (existsSync(webDist)) {
    app.register(fastifyStatic, { root: webDist, prefix: '/', wildcard: false });
  }
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/v1') || request.url === '/health') {
      void reply.status(404).send(errorBody('NOT_FOUND', 'Recurso não encontrado.'));
      return;
    }
    if (existsSync(join(webDist, 'index.html'))) {
      void reply.sendFile('index.html');
      return;
    }
    void reply.status(404).send(errorBody('NOT_FOUND', 'Recurso não encontrado.'));
  });

  return app;
}
