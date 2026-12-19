/**
 * mei-no-azul — autenticação.
 *
 * - Senha: argon2id (hash forte com salt). Nunca em texto claro, nunca em log.
 * - Sessão: token aleatório de 256 bits; no banco fica só o SHA-256 do token.
 *   Cookie HttpOnly + Secure (produção) + SameSite=Lax, expiração de 1 h
 *   com renovação deslizante (renova quando faltam menos de 30 min).
 * - CSRF: double-submit cookie — o token CSRF vai num cookie legível por JS
 *   e precisa voltar no header `x-csrf-token` em toda mutação autenticada.
 * - Bloqueio por conta: 5 falhas → bloqueio de 15 min; depois, 60 min.
 *   O bloqueio é por e-mail (conta), não só por IP.
 * - Senha vazada (HIBP): checagem por k-anonimato na API de range do
 *   Have I Been Pwned (a senha nunca sai do servidor). Se a rede falhar,
 *   cai para a lista local de senhas comuns — nunca aceita senha fraca
 *   silenciosamente. Em teste, a checagem de rede é pulada (env
 *   SKIP_HIBP_CHECK=true) para não depender de internet.
 */

import argon2 from 'argon2';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import type { Store } from './store.js';

export const SESSION_COOKIE = 'mei_session';
export const CSRF_COOKIE = 'mei_csrf';
export const SESSION_TTL_MS = 60 * 60 * 1000; // 1 h
export const SESSION_RENEW_BEFORE_MS = 30 * 60 * 1000; // renova quando faltam 30 min
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;
export const LOCKOUT_EXTENDED_MS = 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function newSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export function newCsrfToken(): string {
  return randomBytes(32).toString('hex');
}

export function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/** Senhas que aparecem em praticamente toda lista de senhas vazadas. */
const COMMON_PASSWORDS = new Set([
  'senha123456', 'senha12345678', '123456789012', 'qwerty123456', 'brasil123456',
  'password1234', 'admin12345678', 'letmein12345', 'welcome12345', 'mudarsenha1',
  'senha1234567', '1234567890ab', 'abcdefgh1234', 'iloveyou1234', 'monkey123456',
  'dragon123456', 'master123456', 'sunshine1234', 'princess1234', 'football1234',
]);

export function isCommonPassword(password: string): boolean {
  return COMMON_PASSWORDS.has(password.toLowerCase());
}

interface HibpCheck {
  leaked: boolean;
  checked: boolean;
}

/** Checa a senha contra o HIBP por k-anonimato (só o prefixo do SHA-1 sai). */
export async function checkPasswordLeaked(password: string): Promise<HibpCheck> {
  if (process.env.SKIP_HIBP_CHECK === 'true') {
    return { leaked: isCommonPassword(password), checked: false };
  }
  if (isCommonPassword(password)) return { leaked: true, checked: true };
  try {
    // SHA-1 aqui é exigido pelo protocolo da API de range do HIBP
    // (k-anonimato): só os 5 primeiros caracteres hex saem do servidor e o
    // hash nunca é armazenado. Não é hash de armazenamento de senha.
    // codeql[js/insufficient-password-hash]: SHA-1 exigido pelo protocolo HIBP; não é armazenamento de senha.
    const sha1 = createHash('sha1').update(password).digest('hex').toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'mei-no-azul (verificacao de senha vazada)' },
      });
      if (!response.ok) return { leaked: isCommonPassword(password), checked: false };
      const body = await response.text();
      const leaked = body.split('\n').some((line) => line.split(':')[0]?.trim() === suffix);
      return { leaked, checked: true };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    // Rede indisponível: não travar o cadastro, mas manter a lista local.
    return { leaked: isCommonPassword(password), checked: false };
  }
}

export interface LoginGate {
  allowed: boolean;
  lockedUntil: string | null;
  attempts: number;
}

export async function checkLoginGate(store: Store, email: string): Promise<LoginGate> {
  const attempt = await store.getLoginAttempt(email);
  if (!attempt) return { allowed: true, lockedUntil: null, attempts: 0 };
  if (attempt.locked_until && new Date(attempt.locked_until).getTime() > Date.now()) {
    return { allowed: false, lockedUntil: attempt.locked_until, attempts: attempt.attempts };
  }
  return { allowed: true, lockedUntil: null, attempts: attempt.attempts };
}

export async function recordFailedLogin(store: Store, email: string): Promise<void> {
  let attempt = await store.getLoginAttempt(email);
  // Decaimento (auditoria 12/12): bloqueio expirado há mais que a janela
  // não re-trava na primeira falha seguinte — contador zera.
  if (
    attempt &&
    (!attempt.locked_until || new Date(attempt.locked_until).getTime() <= Date.now()) &&
    Date.now() - new Date(attempt.updated_at).getTime() > LOCKOUT_MS
  ) {
    await store.clearLoginAttempts(email);
    attempt = null;
  }
  const attempts = (attempt?.attempts ?? 0) + 1;
  let lockedUntil: string | null = null;
  if (attempts >= MAX_FAILED_LOGINS) {
    // Bloqueio progressivo: 15 min nas primeiras vezes; 60 min a partir de 10 falhas.
    const ms = attempts >= 10 ? LOCKOUT_EXTENDED_MS : LOCKOUT_MS;
    lockedUntil = new Date(Date.now() + ms).toISOString();
  }
  await store.recordFailedLogin(email, lockedUntil);
}

export function newSessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_MS);
}

export function shouldRenewSession(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() - Date.now() < SESSION_RENEW_BEFORE_MS;
}
