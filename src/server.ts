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
 *
 * Rotas por responsabilidade em src/routes/ e helpers em
 * src/http-helpers.ts (auditoria quíntupla 17/12/2026).
 */

import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import fastifyHelmet from '@fastify/helmet';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  hashToken,
  newSessionExpiry,
  shouldRenewSession,
  tokensEqual,
} from './auth.js';
import {
  clearSessionCookies,
  errorBody,
  setSessionCookies,
  type AppContext,
} from './http-helpers.js';
import { registerAuthRoutes } from './routes/auth.js';
import { isProductionEnv } from './config.js';
import { registerProfileTransactionRoutes } from './routes/profile-transactions.js';
import { registerFinanceRoutes } from './routes/finance.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export type { AppContext } from './http-helpers.js';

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
    available: config.seedDemo && !isProductionEnv(config.nodeEnv),
  }));


  registerAuthRoutes(app, ctx);
  registerProfileTransactionRoutes(app, ctx);
  registerFinanceRoutes(app, ctx);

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
