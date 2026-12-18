/**
 * Helpers HTTP compartilhados pelas rotas (extraídos de server.ts na
 * auditoria quíntupla de 17/12/2026 — monolito de UI acima de 800 linhas).
 */
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { isProductionEnv, type AppConfig } from './config.js';
import type { Store } from './store.js';
import { CSRF_COOKIE, SESSION_COOKIE, SESSION_TTL_MS } from './auth.js';
import { DAS_DUE_DAY } from './constants.js';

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

export interface AuthedRequest extends FastifyRequest {
  userId: string;
  userName: string;
  userEmail: string;
  sessionId: string;
}

export function isAuthed(req: FastifyRequest): req is AuthedRequest {
  return typeof req.userId === 'string';
}

export function errorBody(code: string, message: string): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

export function zodIssues(error: z.ZodError): Array<{ campo: string; mensagem: string }> {
  return error.issues.map((issue) => ({
    campo: issue.path.join('.') || '(corpo)',
    mensagem: issue.message,
  }));
}

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): { ok: true; data: T } | { ok: false; reply: { status: number; body: unknown } } {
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

export function parseQuery<T>(schema: z.ZodType<T>, query: unknown): { ok: true; data: T } | { ok: false; reply: { status: number; body: unknown } } {
  const result = schema.safeParse(query);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    reply: { status: 422, body: errorBody('VALIDATION_ERROR', 'Parâmetros inválidos.') },
  };
}

export function parseParams(schema: z.ZodType<{ id: string }>, params: unknown): { ok: true; data: { id: string } } | { ok: false; reply: { status: number; body: unknown } } {
  const result = schema.safeParse(params);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, reply: { status: 422, body: errorBody('VALIDATION_ERROR', 'Parâmetros inválidos.') } };
}

export function setSessionCookies(reply: FastifyReply, config: AppConfig, token: string, csrf: string): void {
  const secure = isProductionEnv(config.nodeEnv);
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

export function clearSessionCookies(reply: FastifyReply, config: AppConfig): void {
  const secure = isProductionEnv(config.nodeEnv);
  reply.clearCookie(SESSION_COOKIE, { httpOnly: true, secure, sameSite: 'lax', path: '/' });
  reply.clearCookie(CSRF_COOKIE, { secure, sameSite: 'lax', path: '/' });
}

export function monthLabel(competencia: string): string {
  const [y, m] = competencia.split('-');
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${meses[Number(m) - 1]}/${y}`;
}

export function dueDateForCompetencia(competencia: string): string {
  const [y, m] = competencia.split('-').map(Number);
  // Vencimento: dia 20 do mês seguinte à competência.
  const next = new Date(Date.UTC(y, (m ?? 1), DAS_DUE_DAY));
  return next.toISOString().slice(0, 10);
}

