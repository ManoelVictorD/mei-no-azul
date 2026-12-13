import { Pool, type QueryResultRow } from 'pg';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AuditRow,
  ChecklistRow,
  DasRow,
  DebtRow,
  LoginAttemptRow,
  MeiProfileRow,
  SessionRow,
  Store,
  TransactionRow,
  UserRow,
} from './store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

function nowIso(): string {
  return new Date().toISOString();
}

/** Converte `?` (dialeto SQLite) para `$1, $2, ...` (dialeto Postgres). */
function toPgParams(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

/** Normaliza linha do pg: Date -> string ISO, boolean -> número onde a interface espera. */
function normRow(row: QueryResultRow): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) out[key] = value.toISOString();
    else out[key] = value;
  }
  return out;
}

function dateOnly(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function toSessionRow(row: Record<string, unknown>): SessionRow {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    token_hash: row.token_hash as string,
    csrf_token: row.csrf_token as string,
    expires_at: row.expires_at as string,
    created_at: row.created_at as string,
    revoked: row.revoked === true || row.revoked === 1 ? 1 : 0,
  };
}

function toProfileRow(row: Record<string, unknown>): MeiProfileRow {
  return {
    user_id: row.user_id as string,
    business_name: row.business_name as string,
    cnpj: (row.cnpj as string | null) ?? null,
    activity_type: row.activity_type as string,
    das_value_cents: Number(row.das_value_cents),
    simples_ceiling_cents: Number(row.simples_ceiling_cents),
    opened_on: dateOnly(row.opened_on),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

function toTransactionRow(row: Record<string, unknown>): TransactionRow {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    kind: row.kind as 'receita' | 'despesa',
    description: row.description as string,
    category: row.category as string,
    amount_cents: Number(row.amount_cents),
    occurred_on: dateOnly(row.occurred_on) as string,
    created_at: row.created_at as string,
  };
}

function toDasRow(row: Record<string, unknown>): DasRow {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    competencia: row.competencia as string,
    amount_cents: Number(row.amount_cents),
    due_on: dateOnly(row.due_on) as string,
    status: row.status as DasRow['status'],
    paid_on: dateOnly(row.paid_on),
    created_at: row.created_at as string,
  };
}

function toDebtRow(row: Record<string, unknown>): DebtRow {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    origin: row.origin as string,
    description: row.description as string,
    amount_cents: Number(row.amount_cents),
    due_on: dateOnly(row.due_on) as string,
    status: row.status as DebtRow['status'],
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

function toChecklistRow(row: Record<string, unknown>): ChecklistRow {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    item_key: row.item_key as string,
    label: row.label as string,
    done: row.done === true || row.done === 1 ? 1 : 0,
    done_at: row.done_at ? (row.done_at as string) : null,
    updated_at: row.updated_at as string,
  };
}

export class PostgresStore implements Store {
  kind = 'postgres' as const;
  private pool: Pool;

  constructor(connectionString: string) {
    // SSL só quando a URL pede (sslmode=require/verify-ca/verify-full).
    // Um Postgres local (docker-compose, serviço do CI) não tem SSL e o
    // driver falha com "The server does not support SSL connections" se
    // SSL for forçado. Postgres gerenciado (Neon, Supabase, RDS...):
    // acrescente ?sslmode=require à DATABASE_URL.
    const sslmode = new URL(connectionString).searchParams.get('sslmode');
    // require/verify-ca/verify-full: TLS com verificação de certificado
    // (ssl: true = rejectUnauthorized). Nunca rejectUnauthorized: false —
    // isso aceitaria certificado falso de um MITM (baseline B3, exceção
    // E1 encerrada na auditoria integral de 13/12/2026).
    const ssl =
      sslmode === 'require' || sslmode === 'verify-ca' || sslmode === 'verify-full'
        ? true
        : undefined;
    this.pool = new Pool({ connectionString, ...(ssl !== undefined ? { ssl } : {}) });
  }

  async init(): Promise<void> {
    const sql = readFileSync(join(__dirname, '..', 'migrations', '001_init_postgres.sql'), 'utf-8');
    await this.pool.query(sql);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private async one<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    const result = await this.pool.query(toPgParams(sql), params);
    if (result.rows.length === 0) return null;
    return normRow(result.rows[0]) as T;
  }

  private async many<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query(toPgParams(sql), params);
    return result.rows.map((r) => normRow(r) as T);
  }

  private async exec(sql: string, params: unknown[] = []): Promise<number> {
    const result = await this.pool.query(toPgParams(sql), params);
    return result.rowCount ?? 0;
  }

  async createUser(input: { id: string; name: string; email: string; passwordHash: string }): Promise<UserRow> {
    const now = nowIso();
    await this.exec(
      'INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [input.id, input.name, input.email, input.passwordHash, now, now],
    );
    const row = await this.one<UserRow>('SELECT * FROM users WHERE id = ?', [input.id]);
    if (!row) throw new Error('Falha ao criar usuário.');
    return row;
  }

  async findUserByEmail(email: string): Promise<UserRow | null> {
    return this.one<UserRow>('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
  }

  async findUserById(id: string): Promise<UserRow | null> {
    return this.one<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    await this.exec('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [passwordHash, nowIso(), userId]);
  }

  async createSession(input: { id: string; userId: string; tokenHash: string; csrfToken: string; expiresAt: string }): Promise<void> {
    await this.exec(
      'INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at, created_at, revoked) VALUES (?, ?, ?, ?, ?, ?, false)',
      [input.id, input.userId, input.tokenHash, input.csrfToken, input.expiresAt, nowIso()],
    );
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRow | null> {
    const row = await this.one<Record<string, unknown>>('SELECT * FROM sessions WHERE token_hash = ?', [tokenHash]);
    return row ? toSessionRow(row) : null;
  }

  async touchSession(id: string, expiresAt: string): Promise<void> {
    await this.exec('UPDATE sessions SET expires_at = ? WHERE id = ?', [expiresAt, id]);
  }

  async revokeSession(id: string): Promise<void> {
    await this.exec('UPDATE sessions SET revoked = true WHERE id = ?', [id]);
  }

  async revokeAllSessionsForUser(userId: string, exceptId?: string): Promise<void> {
    if (exceptId) {
      await this.exec('UPDATE sessions SET revoked = true WHERE user_id = ? AND id != ?', [userId, exceptId]);
    } else {
      await this.exec('UPDATE sessions SET revoked = true WHERE user_id = ?', [userId]);
    }
  }

  async deleteExpiredSessions(): Promise<number> {
    return this.exec('DELETE FROM sessions WHERE expires_at < ? OR revoked = true', [nowIso()]);
  }

  async getLoginAttempt(email: string): Promise<LoginAttemptRow | null> {
    const row = await this.one<Record<string, unknown>>('SELECT * FROM login_attempts WHERE email = ?', [email.toLowerCase()]);
    if (!row) return null;
    return {
      email: row.email as string,
      attempts: Number(row.attempts),
      locked_until: row.locked_until ? (row.locked_until as string) : null,
      updated_at: row.updated_at as string,
    };
  }

  async recordFailedLogin(email: string, lockedUntil: string | null): Promise<void> {
    const normalized = email.toLowerCase();
    const existing = await this.getLoginAttempt(normalized);
    const now = nowIso();
    if (existing) {
      await this.exec(
        'UPDATE login_attempts SET attempts = attempts + 1, locked_until = ?, updated_at = ? WHERE email = ?',
        [lockedUntil, now, normalized],
      );
    } else {
      await this.exec(
        'INSERT INTO login_attempts (email, attempts, locked_until, updated_at) VALUES (?, 1, ?, ?)',
        [normalized, lockedUntil, now],
      );
    }
  }

  async clearLoginAttempts(email: string): Promise<void> {
    await this.exec('DELETE FROM login_attempts WHERE email = ?', [email.toLowerCase()]);
  }

  async getProfile(userId: string): Promise<MeiProfileRow | null> {
    const row = await this.one<Record<string, unknown>>('SELECT * FROM mei_profiles WHERE user_id = ?', [userId]);
    return row ? toProfileRow(row) : null;
  }

  async upsertProfile(input: {
    userId: string;
    businessName: string;
    cnpj: string | null;
    activityType: string;
    dasValueCents: number;
    simplesCeilingCents: number;
    openedOn: string | null;
  }): Promise<MeiProfileRow> {
    const now = nowIso();
    await this.exec(
      `INSERT INTO mei_profiles (user_id, business_name, cnpj, activity_type, das_value_cents, simples_ceiling_cents, opened_on, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         business_name = excluded.business_name,
         cnpj = excluded.cnpj,
         activity_type = excluded.activity_type,
         das_value_cents = excluded.das_value_cents,
         simples_ceiling_cents = excluded.simples_ceiling_cents,
         opened_on = excluded.opened_on,
         updated_at = excluded.updated_at`,
      [input.userId, input.businessName, input.cnpj, input.activityType, input.dasValueCents, input.simplesCeilingCents, input.openedOn, now, now],
    );
    const row = await this.getProfile(input.userId);
    if (!row) throw new Error('Falha ao salvar perfil.');
    return row;
  }

  async createTransaction(input: {
    id: string; userId: string; kind: 'receita' | 'despesa'; description: string;
    category: string; amountCents: number; occurredOn: string;
  }): Promise<TransactionRow> {
    await this.exec(
      'INSERT INTO transactions (id, user_id, kind, description, category, amount_cents, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [input.id, input.userId, input.kind, input.description, input.category, input.amountCents, input.occurredOn, nowIso()],
    );
    const row = await this.one<Record<string, unknown>>('SELECT * FROM transactions WHERE id = ?', [input.id]);
    if (!row) throw new Error('Falha ao criar lançamento.');
    return toTransactionRow(row);
  }

  async createTransactionsBatch(inputs: Array<{
    id: string; userId: string; kind: 'receita' | 'despesa'; description: string;
    category: string; amountCents: number; occurredOn: string;
  }>): Promise<number> {
    // ON CONFLICT DO NOTHING (auditoria 12/12): reenviar o mesmo CSV
    // não duplica; ids determinísticos vêm do servidor.
    let inserted = 0;
    for (const input of inputs) {
      inserted += await this.exec(
        'INSERT INTO transactions (id, user_id, kind, description, category, amount_cents, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING',
        [input.id, input.userId, input.kind, input.description, input.category, input.amountCents, input.occurredOn, nowIso()],
      );
    }
    return inserted;
  }

  async listTransactions(userId: string, filter: { year?: number; month?: number; kind?: string; limit?: number; offset?: number }): Promise<TransactionRow[]> {
    const where: string[] = ['user_id = ?'];
    const params: Array<string | number> = [userId];
    if (filter.year !== undefined) {
      where.push("substr(occurred_on::text, 1, 4) = ?");
      params.push(String(filter.year));
    }
    if (filter.month !== undefined) {
      where.push("substr(occurred_on::text, 6, 2) = ?");
      params.push(String(filter.month).padStart(2, '0'));
    }
    if (filter.kind) {
      where.push('kind = ?');
      params.push(filter.kind);
    }
    const limit = Math.min(filter.limit ?? 200, 500);
    const offset = filter.offset ?? 0;
    const rows = await this.many<Record<string, unknown>>(
      `SELECT * FROM transactions WHERE ${where.join(' AND ')} ORDER BY occurred_on DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return rows.map(toTransactionRow);
  }

  async countTransactions(userId: string, filter: { year?: number; month?: number; kind?: string }): Promise<number> {
    const where: string[] = ['user_id = ?'];
    const params: Array<string | number> = [userId];
    if (filter.year !== undefined) {
      where.push("substr(occurred_on::text, 1, 4) = ?");
      params.push(String(filter.year));
    }
    if (filter.month !== undefined) {
      where.push("substr(occurred_on::text, 6, 2) = ?");
      params.push(String(filter.month).padStart(2, '0'));
    }
    if (filter.kind) {
      where.push('kind = ?');
      params.push(filter.kind);
    }
    const row = await this.one<{ n: string | number }>(`SELECT COUNT(*) AS n FROM transactions WHERE ${where.join(' AND ')}`, params);
    return Number(row?.n ?? 0);
  }

  async findTransaction(userId: string, id: string): Promise<TransactionRow | null> {
    const row = await this.one<Record<string, unknown>>('SELECT * FROM transactions WHERE id = ? AND user_id = ?', [id, userId]);
    return row ? toTransactionRow(row) : null;
  }

  async updateTransaction(userId: string, id: string, patch: { kind: 'receita' | 'despesa'; description: string; category: string; amountCents: number; occurredOn: string }): Promise<TransactionRow | null> {
    const changed = await this.exec(
      'UPDATE transactions SET kind = ?, description = ?, category = ?, amount_cents = ?, occurred_on = ? WHERE id = ? AND user_id = ?',
      [patch.kind, patch.description, patch.category, patch.amountCents, patch.occurredOn, id, userId],
    );
    if (changed === 0) return null;
    return this.findTransaction(userId, id);
  }

  async deleteTransaction(userId: string, id: string): Promise<boolean> {
    const changed = await this.exec('DELETE FROM transactions WHERE id = ? AND user_id = ?', [id, userId]);
    return changed > 0;
  }

  async sumTransactionsByMonth(userId: string, year: number): Promise<Array<{ month: string; receitas: number; despesas: number }>> {
    const rows = await this.many<{ month: string; kind: string; total: string | number }>(
      `SELECT substr(occurred_on::text, 1, 7) AS month, kind, SUM(amount_cents) AS total
       FROM transactions WHERE user_id = ? AND substr(occurred_on::text, 1, 4) = ?
       GROUP BY month, kind ORDER BY month`,
      [userId, String(year)],
    );
    const byMonth = new Map<string, { receitas: number; despesas: number }>();
    for (const r of rows) {
      const entry = byMonth.get(r.month) ?? { receitas: 0, despesas: 0 };
      if (r.kind === 'receita') entry.receitas = Number(r.total);
      else entry.despesas = Number(r.total);
      byMonth.set(r.month, entry);
    }
    return [...byMonth.entries()].map(([month, v]) => ({ month, ...v }));
  }

  async sumRevenueYear(userId: string, year: number): Promise<number> {
    const row = await this.one<{ total: string | number | null }>(
      "SELECT SUM(amount_cents) AS total FROM transactions WHERE user_id = ? AND kind = 'receita' AND substr(occurred_on::text, 1, 4) = ?",
      [userId, String(year)],
    );
    return Number(row?.total ?? 0);
  }

  async upsertDas(input: { id: string; userId: string; competencia: string; amountCents: number; dueOn: string }): Promise<DasRow> {
    const existing = await this.one<Record<string, unknown>>(
      'SELECT * FROM das_records WHERE user_id = ? AND competencia = ?',
      [input.userId, input.competencia],
    );
    if (existing) return toDasRow(existing);
    await this.exec(
      "INSERT INTO das_records (id, user_id, competencia, amount_cents, due_on, status, paid_on, created_at) VALUES (?, ?, ?, ?, ?, 'pendente', NULL, ?)",
      [input.id, input.userId, input.competencia, input.amountCents, input.dueOn, nowIso()],
    );
    const row = await this.one<Record<string, unknown>>('SELECT * FROM das_records WHERE id = ?', [input.id]);
    if (!row) throw new Error('Falha ao criar DAS.');
    return toDasRow(row);
  }

  async listDas(userId: string, year: number): Promise<DasRow[]> {
    const rows = await this.many<Record<string, unknown>>(
      'SELECT * FROM das_records WHERE user_id = ? AND substr(competencia, 1, 4) = ? ORDER BY competencia',
      [userId, String(year)],
    );
    return rows.map(toDasRow);
  }

  async findDas(userId: string, id: string): Promise<DasRow | null> {
    const row = await this.one<Record<string, unknown>>('SELECT * FROM das_records WHERE id = ? AND user_id = ?', [id, userId]);
    return row ? toDasRow(row) : null;
  }

  async markDasPaid(userId: string, id: string, paidOn: string): Promise<DasRow | null> {
    const changed = await this.exec(
      "UPDATE das_records SET status = 'pago', paid_on = ? WHERE id = ? AND user_id = ?",
      [paidOn, id, userId],
    );
    if (changed === 0) return null;
    return this.findDas(userId, id);
  }

  async markDasOverdue(userId: string, today: string): Promise<number> {
    return this.exec(
      "UPDATE das_records SET status = 'atrasado' WHERE user_id = ? AND status = 'pendente' AND due_on < ?",
      [userId, today],
    );
  }

  async createDebt(input: { id: string; userId: string; origin: string; description: string; amountCents: number; dueOn: string; status: string }): Promise<DebtRow> {
    const now = nowIso();
    await this.exec(
      'INSERT INTO debts (id, user_id, origin, description, amount_cents, due_on, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [input.id, input.userId, input.origin, input.description, input.amountCents, input.dueOn, input.status, now, now],
    );
    const row = await this.one<Record<string, unknown>>('SELECT * FROM debts WHERE id = ?', [input.id]);
    if (!row) throw new Error('Falha ao criar dívida.');
    return toDebtRow(row);
  }

  async listDebts(userId: string): Promise<DebtRow[]> {
    const rows = await this.many<Record<string, unknown>>('SELECT * FROM debts WHERE user_id = ? ORDER BY due_on, created_at', [userId]);
    return rows.map(toDebtRow);
  }

  async findDebt(userId: string, id: string): Promise<DebtRow | null> {
    const row = await this.one<Record<string, unknown>>('SELECT * FROM debts WHERE id = ? AND user_id = ?', [id, userId]);
    return row ? toDebtRow(row) : null;
  }

  async updateDebt(userId: string, id: string, patch: { origin: string; description: string; amountCents: number; dueOn: string; status: string }): Promise<DebtRow | null> {
    const changed = await this.exec(
      'UPDATE debts SET origin = ?, description = ?, amount_cents = ?, due_on = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      [patch.origin, patch.description, patch.amountCents, patch.dueOn, patch.status, nowIso(), id, userId],
    );
    if (changed === 0) return null;
    return this.findDebt(userId, id);
  }

  async deleteDebt(userId: string, id: string): Promise<boolean> {
    const changed = await this.exec('DELETE FROM debts WHERE id = ? AND user_id = ?', [id, userId]);
    return changed > 0;
  }

  async sumOpenDebts(userId: string): Promise<number> {
    const row = await this.one<{ total: string | number | null }>(
      "SELECT SUM(amount_cents) AS total FROM debts WHERE user_id = ? AND status IN ('aberta', 'parcelada', 'vencida')",
      [userId],
    );
    return Number(row?.total ?? 0);
  }

  async getChecklist(userId: string): Promise<ChecklistRow[]> {
    const rows = await this.many<Record<string, unknown>>('SELECT * FROM checklist_items WHERE user_id = ? ORDER BY item_key', [userId]);
    return rows.map(toChecklistRow);
  }

  async setChecklistItem(userId: string, itemKey: string, label: string, done: boolean): Promise<ChecklistRow> {
    const now = nowIso();
    const id = `${userId}:${itemKey}`;
    await this.exec(
      `INSERT INTO checklist_items (id, user_id, item_key, label, done, done_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, item_key) DO UPDATE SET
         label = excluded.label, done = excluded.done, done_at = excluded.done_at, updated_at = excluded.updated_at`,
      [id, userId, itemKey, label, done, done ? now : null, now],
    );
    const row = await this.one<Record<string, unknown>>('SELECT * FROM checklist_items WHERE user_id = ? AND item_key = ?', [userId, itemKey]);
    if (!row) throw new Error('Falha ao salvar item do checklist.');
    return toChecklistRow(row);
  }

  async audit(input: { userId: string | null; action: string; resource: string; resourceId?: string | null }): Promise<void> {
    await this.exec(
      'INSERT INTO audit_log (user_id, action, resource, resource_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [input.userId, input.action, input.resource, input.resourceId ?? null, nowIso()],
    );
  }

  async listAudit(userId: string, limit: number): Promise<AuditRow[]> {
    const rows = await this.many<Record<string, unknown>>(
      'SELECT * FROM audit_log WHERE user_id = ? ORDER BY id DESC LIMIT ?',
      [userId, Math.min(limit, 100)],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      user_id: (r.user_id as string | null) ?? null,
      action: r.action as string,
      resource: r.resource as string,
      resource_id: (r.resource_id as string | null) ?? null,
      created_at: r.created_at as string,
    }));
  }
}
