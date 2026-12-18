/**
 * Rotas de autenticação, sessão, /v1/me (extraídas de server.ts,
 * auditoria quíntupla 17/12/2026). Comportamento idêntico.
 */
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import {
  checkLoginGate, checkPasswordLeaked, hashPassword, hashToken,
  newCsrfToken, newSessionExpiry, newSessionToken, recordFailedLogin,
  verifyPassword,
} from '../auth.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../schemas.js';
import { ACTIVITY_LABELS, DAS_2026_CENTS, SIMPLES_CEILING_CENTS_2026 } from '../constants.js';
import { clearSessionCookies, errorBody, isAuthed, parseBody, setSessionCookies, type AppContext } from '../http-helpers.js';
import { isProductionEnv } from '../config.js';

export function registerAuthRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { config, store } = ctx;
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
    if (!leaked.checked && isProductionEnv(config.nodeEnv)) {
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
    if (!config.seedDemo || isProductionEnv(config.nodeEnv)) {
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
    if (!leaked.checked && isProductionEnv(config.nodeEnv)) {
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

}
