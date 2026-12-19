import Database from 'better-sqlite3';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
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

function toSessionRow(row: Record<string, unknown>): SessionRow {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    token_hash: row.token_hash as string,
    csrf_token: row.csrf_token as string,
    expires_at: row.expires_at as string,
    created_at: row.created_at as string,
    revoked: Number(row.revoked),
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
    opened_on: (row.opened_on as string | null) ?? null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

export class SqliteStore implements Store {
  kind = 'sqlite' as const;
  private db: Database.Database;

  constructor(path: string) {
    mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('journal_mode = WAL');
  }

  async init(): Promise<void> {
    const sql = readFileSync(join(__dirname, '..', 'migrations', '001_init_sqlite.sql'), 'utf-8');
    this.db.exec(sql);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  private row<T>(sql: string, ...params: Array<string | number | null>): T | null {
    const result = this.db.prepare(sql).get(...params) as Record<string, unknown> | undefined;
    return (result ?? null) as T | null;
  }

  private all<T>(sql: string, ...params: Array<string | number | null>): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }

  private run(sql: string, ...params: Array<string | number | null>): { changes: number } {
    return this.db.prepare(sql).run(...params);
  }

  async createUser(input: { id: string; name: string; email: string; passwordHash: string }): Promise<UserRow> {
    const now = nowIso();
    this.run(
      'INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      input.id, input.name, input.email, input.passwordHash, now, now,
    );
    const row = this.row<UserRow>('SELECT * FROM users WHERE id = ?', input.id);
    if (!row) throw new Error('Falha ao criar usuário.');
    return row;
  }

  async findUserByEmail(email: string): Promise<UserRow | null> {
    return this.row<UserRow>('SELECT * FROM users WHERE email = ?', email.toLowerCase());
  }

  async findUserById(id: string): Promise<UserRow | null> {
    return this.row<UserRow>('SELECT * FROM users WHERE id = ?', id);
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    this.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', passwordHash, nowIso(), userId);
  }

  async createSession(input: { id: string; userId: string; tokenHash: string; csrfToken: string; expiresAt: string }): Promise<void> {
    this.run(
      'INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at, created_at, revoked) VALUES (?, ?, ?, ?, ?, ?, 0)',
      input.id, input.userId, input.tokenHash, input.csrfToken, input.expiresAt, nowIso(),
    );
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRow | null> {
    const row = this.row<Record<string, unknown>>('SELECT * FROM sessions WHERE token_hash = ?', tokenHash);
    return row ? toSessionRow(row) : null;
  }

  async touchSession(id: string, expiresAt: string): Promise<void> {
    this.run('UPDATE sessions SET expires_at = ? WHERE id = ?', expiresAt, id);
  }

  async revokeSession(id: string): Promise<void> {
    this.run('UPDATE sessions SET revoked = 1 WHERE id = ?', id);
  }

  async revokeAllSessionsForUser(userId: string, exceptId?: string): Promise<void> {
    if (exceptId) {
      this.run('UPDATE sessions SET revoked = 1 WHERE user_id = ? AND id != ?', userId, exceptId);
    } else {
      this.run('UPDATE sessions SET revoked = 1 WHERE user_id = ?', userId);
    }
  }

  async deleteExpiredSessions(): Promise<number> {
    const result = this.run('DELETE FROM sessions WHERE expires_at < ? OR revoked = 1', nowIso());
    return result.changes;
  }

  async getLoginAttempt(email: string): Promise<LoginAttemptRow | null> {
    return this.row<LoginAttemptRow>('SELECT * FROM login_attempts WHERE email = ?', email.toLowerCase());
  }

  async recordFailedLogin(email: string, lockedUntil: string | null): Promise<void> {
    const normalized = email.toLowerCase();
    const existing = await this.getLoginAttempt(normalized);
    const now = nowIso();
    if (existing) {
      this.run(
        'UPDATE login_attempts SET attempts = attempts + 1, locked_until = ?, updated_at = ? WHERE email = ?',
        lockedUntil, now, normalized,
      );
    } else {
      this.run(
        'INSERT INTO login_attempts (email, attempts, locked_until, updated_at) VALUES (?, 1, ?, ?)',
        normalized, lockedUntil, now,
      );
    }
  }

  async clearLoginAttempts(email: string): Promise<void> {
    this.run('DELETE FROM login_attempts WHERE email = ?', email.toLowerCase());
  }

  async getProfile(userId: string): Promise<MeiProfileRow | null> {
    const row = this.row<Record<string, unknown>>('SELECT * FROM mei_profiles WHERE user_id = ?', userId);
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
    this.run(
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
      input.userId, input.businessName, input.cnpj, input.activityType,
      input.dasValueCents, input.simplesCeilingCents, input.openedOn, now, now,
    );
    const row = await this.getProfile(input.userId);
    if (!row) throw new Error('Falha ao salvar perfil.');
    return row;
  }

  async createTransaction(input: {
    id: string; userId: string; kind: 'receita' | 'despesa'; description: string;
    category: string; amountCents: number; occurredOn: string;
  }): Promise<TransactionRow> {
    this.run(
      'INSERT INTO transactions (id, user_id, kind, description, category, amount_cents, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      input.id, input.userId, input.kind, input.description, input.category, input.amountCents, input.occurredOn, nowIso(),
    );
    const row = this.row<TransactionRow>('SELECT * FROM transactions WHERE id = ?', input.id);
    if (!row) throw new Error('Falha ao criar lançamento.');
    return row;
  }

  async createTransactionsBatch(inputs: Array<{
    id: string; userId: string; kind: 'receita' | 'despesa'; description: string;
    category: string; amountCents: number; occurredOn: string;
  }>): Promise<number> {
    // Transação + INSERT OR IGNORE (auditoria 12/12): falha no meio não
    // deixa importação parcial; reenviar o mesmo CSV não duplica.
    const insert = this.db.prepare(
      'INSERT OR IGNORE INTO transactions (id, user_id, kind, description, category, amount_cents, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const runAll = this.db.transaction((rows: typeof inputs) => {
      let inserted = 0;
      for (const input of rows) {
        const result = insert.run(
          input.id, input.userId, input.kind, input.description, input.category,
          input.amountCents, input.occurredOn, nowIso(),
        );
        inserted += result.changes;
      }
      return inserted;
    });
    return runAll(inputs);
  }

  async listTransactions(userId: string, filter: { year?: number; month?: number; kind?: string; limit?: number; offset?: number }): Promise<TransactionRow[]> {
    // Query 100% estatica (Onda G5, CodeQL js/sql-injection): filtro
    // ausente vira parametro NULL, nunca interpolacao de string no SQL.
    const limit = Math.min(filter.limit ?? 200, 500);
    const offset = filter.offset ?? 0;
    return this.all<TransactionRow>(
      'SELECT * FROM transactions WHERE user_id = ? AND (? IS NULL OR substr(occurred_on, 1, 4) = ?) AND (? IS NULL OR substr(occurred_on, 6, 2) = ?) AND (? IS NULL OR kind = ?) ORDER BY occurred_on DESC, created_at DESC LIMIT ? OFFSET ?',
      userId,
      filter.year === undefined ? null : String(filter.year),
      filter.year === undefined ? null : String(filter.year),
      filter.month === undefined ? null : String(filter.month).padStart(2, '0'),
      filter.month === undefined ? null : String(filter.month).padStart(2, '0'),
      filter.kind ?? null,
      filter.kind ?? null,
      limit, offset,
    );
  }

  async countTransactions(userId: string, filter: { year?: number; month?: number; kind?: string }): Promise<number> {
    const row = this.row<{ n: number }>(
      'SELECT COUNT(*) AS n FROM transactions WHERE user_id = ? AND (? IS NULL OR substr(occurred_on, 1, 4) = ?) AND (? IS NULL OR substr(occurred_on, 6, 2) = ?) AND (? IS NULL OR kind = ?)',
      userId,
      filter.year === undefined ? null : String(filter.year),
      filter.year === undefined ? null : String(filter.year),
      filter.month === undefined ? null : String(filter.month).padStart(2, '0'),
      filter.month === undefined ? null : String(filter.month).padStart(2, '0'),
      filter.kind ?? null,
      filter.kind ?? null,
    );
    return row?.n ?? 0;
  }

  async findTransaction(userId: string, id: string): Promise<TransactionRow | null> {
    return this.row<TransactionRow>('SELECT * FROM transactions WHERE id = ? AND user_id = ?', id, userId);
  }

  async updateTransaction(userId: string, id: string, patch: { kind: 'receita' | 'despesa'; description: string; category: string; amountCents: number; occurredOn: string }): Promise<TransactionRow | null> {
    const result = this.run(
      'UPDATE transactions SET kind = ?, description = ?, category = ?, amount_cents = ?, occurred_on = ? WHERE id = ? AND user_id = ?',
      patch.kind, patch.description, patch.category, patch.amountCents, patch.occurredOn, id, userId,
    );
    if (result.changes === 0) return null;
    return this.findTransaction(userId, id);
  }

  async deleteTransaction(userId: string, id: string): Promise<boolean> {
    const result = this.run('DELETE FROM transactions WHERE id = ? AND user_id = ?', id, userId);
    return result.changes > 0;
  }

  async sumTransactionsByMonth(userId: string, year: number): Promise<Array<{ month: string; receitas: number; despesas: number }>> {
    const rows = this.all<{ month: string; kind: string; total: number }>(
      `SELECT substr(occurred_on, 1, 7) AS month, kind, SUM(amount_cents) AS total
       FROM transactions WHERE user_id = ? AND substr(occurred_on, 1, 4) = ?
       GROUP BY month, kind ORDER BY month`,
      userId, String(year),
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
    const row = this.row<{ total: number | null }>(
      "SELECT SUM(amount_cents) AS total FROM transactions WHERE user_id = ? AND kind = 'receita' AND substr(occurred_on, 1, 4) = ?",
      userId, String(year),
    );
    return Number(row?.total ?? 0);
  }

  async upsertDas(input: { id: string; userId: string; competencia: string; amountCents: number; dueOn: string }): Promise<DasRow> {
    const existing = this.row<DasRow>(
      'SELECT * FROM das_records WHERE user_id = ? AND competencia = ?',
      input.userId, input.competencia,
    );
    if (existing) return existing;
    this.run(
      "INSERT INTO das_records (id, user_id, competencia, amount_cents, due_on, status, paid_on, created_at) VALUES (?, ?, ?, ?, ?, 'pendente', NULL, ?)",
      input.id, input.userId, input.competencia, input.amountCents, input.dueOn, nowIso(),
    );
    const row = this.row<DasRow>('SELECT * FROM das_records WHERE id = ?', input.id);
    if (!row) throw new Error('Falha ao criar DAS.');
    return row;
  }

  async listDas(userId: string, year: number): Promise<DasRow[]> {
    return this.all<DasRow>(
      'SELECT * FROM das_records WHERE user_id = ? AND substr(competencia, 1, 4) = ? ORDER BY competencia',
      userId, String(year),
    );
  }

  async findDas(userId: string, id: string): Promise<DasRow | null> {
    return this.row<DasRow>('SELECT * FROM das_records WHERE id = ? AND user_id = ?', id, userId);
  }

  async markDasPaid(userId: string, id: string, paidOn: string): Promise<DasRow | null> {
    const result = this.run(
      "UPDATE das_records SET status = 'pago', paid_on = ? WHERE id = ? AND user_id = ?",
      paidOn, id, userId,
    );
    if (result.changes === 0) return null;
    return this.findDas(userId, id);
  }

  async markDasOverdue(userId: string, today: string): Promise<number> {
    const result = this.run(
      "UPDATE das_records SET status = 'atrasado' WHERE user_id = ? AND status = 'pendente' AND due_on < ?",
      userId, today,
    );
    return result.changes;
  }

  async createDebt(input: { id: string; userId: string; origin: string; description: string; amountCents: number; dueOn: string; status: string }): Promise<DebtRow> {
    const now = nowIso();
    this.run(
      'INSERT INTO debts (id, user_id, origin, description, amount_cents, due_on, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      input.id, input.userId, input.origin, input.description, input.amountCents, input.dueOn, input.status, now, now,
    );
    const row = this.row<DebtRow>('SELECT * FROM debts WHERE id = ?', input.id);
    if (!row) throw new Error('Falha ao criar dívida.');
    return row;
  }

  async listDebts(userId: string): Promise<DebtRow[]> {
    return this.all<DebtRow>('SELECT * FROM debts WHERE user_id = ? ORDER BY due_on, created_at', userId);
  }

  async findDebt(userId: string, id: string): Promise<DebtRow | null> {
    return this.row<DebtRow>('SELECT * FROM debts WHERE id = ? AND user_id = ?', id, userId);
  }

  async updateDebt(userId: string, id: string, patch: { origin: string; description: string; amountCents: number; dueOn: string; status: string }): Promise<DebtRow | null> {
    const result = this.run(
      'UPDATE debts SET origin = ?, description = ?, amount_cents = ?, due_on = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      patch.origin, patch.description, patch.amountCents, patch.dueOn, patch.status, nowIso(), id, userId,
    );
    if (result.changes === 0) return null;
    return this.findDebt(userId, id);
  }

  async deleteDebt(userId: string, id: string): Promise<boolean> {
    const result = this.run('DELETE FROM debts WHERE id = ? AND user_id = ?', id, userId);
    return result.changes > 0;
  }

  async sumOpenDebts(userId: string): Promise<number> {
    const row = this.row<{ total: number | null }>(
      "SELECT SUM(amount_cents) AS total FROM debts WHERE user_id = ? AND status IN ('aberta', 'parcelada', 'vencida')",
      userId,
    );
    return Number(row?.total ?? 0);
  }

  async getChecklist(userId: string): Promise<ChecklistRow[]> {
    return this.all<ChecklistRow>('SELECT * FROM checklist_items WHERE user_id = ? ORDER BY item_key', userId);
  }

  async setChecklistItem(userId: string, itemKey: string, label: string, done: boolean): Promise<ChecklistRow> {
    const now = nowIso();
    const id = `${userId}:${itemKey}`;
    this.run(
      `INSERT INTO checklist_items (id, user_id, item_key, label, done, done_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, item_key) DO UPDATE SET
         label = excluded.label, done = excluded.done, done_at = excluded.done_at, updated_at = excluded.updated_at`,
      id, userId, itemKey, label, done ? 1 : 0, done ? now : null, now,
    );
    const row = this.row<ChecklistRow>('SELECT * FROM checklist_items WHERE user_id = ? AND item_key = ?', userId, itemKey);
    if (!row) throw new Error('Falha ao salvar item do checklist.');
    return row;
  }

  async audit(input: { userId: string | null; action: string; resource: string; resourceId?: string | null }): Promise<void> {
    this.run(
      'INSERT INTO audit_log (user_id, action, resource, resource_id, created_at) VALUES (?, ?, ?, ?, ?)',
      input.userId, input.action, input.resource, input.resourceId ?? null, nowIso(),
    );
  }

  async listAudit(userId: string, limit: number): Promise<AuditRow[]> {
    return this.all<AuditRow>(
      'SELECT * FROM audit_log WHERE user_id = ? ORDER BY id DESC LIMIT ?',
      userId, Math.min(limit, 100),
    );
  }
}
