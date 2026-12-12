/**
 * mei-no-azul — camada de persistência.
 *
 * Dois drivers, uma interface. Produção: Postgres (DATABASE_URL).
 * Demonstração local (sem Docker): SQLite via `better-sqlite3`
 * (compatível com Node 24.22.3+), arquivo em ./data/mei-no-azul.sqlite.
 *
 * Regras de segurança aplicadas aqui:
 * - toda query é parametrizada (nunca concatenação de valor);
 * - todo acesso a dado de usuário é filtrado por user_id no SQL;
 * - a trilha de auditoria é só de acréscimo (trigger impede UPDATE/DELETE).
 */

export type DbValue = string | number | null;

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  csrf_token: string;
  expires_at: string;
  created_at: string;
  revoked: number;
}

export interface MeiProfileRow {
  user_id: string;
  business_name: string;
  cnpj: string | null;
  activity_type: string;
  das_value_cents: number;
  simples_ceiling_cents: number;
  opened_on: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  kind: 'receita' | 'despesa';
  description: string;
  category: string;
  amount_cents: number;
  occurred_on: string;
  created_at: string;
}

export interface DasRow {
  id: string;
  user_id: string;
  competencia: string;
  amount_cents: number;
  due_on: string;
  status: 'pendente' | 'pago' | 'atrasado';
  paid_on: string | null;
  created_at: string;
}

export interface DebtRow {
  id: string;
  user_id: string;
  origin: string;
  description: string;
  amount_cents: number;
  due_on: string;
  status: 'aberta' | 'parcelada' | 'quitada' | 'vencida';
  created_at: string;
  updated_at: string;
}

export interface ChecklistRow {
  id: string;
  user_id: string;
  item_key: string;
  label: string;
  done: number;
  done_at: string | null;
  updated_at: string;
}

export interface AuditRow {
  id: number;
  user_id: string | null;
  action: string;
  resource: string;
  resource_id: string | null;
  created_at: string;
}

export interface LoginAttemptRow {
  email: string;
  attempts: number;
  locked_until: string | null;
  updated_at: string;
}

export interface Store {
  kind: 'sqlite' | 'postgres';
  init(): Promise<void>;
  close(): Promise<void>;
  // Usuários
  createUser(input: { id: string; name: string; email: string; passwordHash: string }): Promise<UserRow>;
  findUserByEmail(email: string): Promise<UserRow | null>;
  findUserById(id: string): Promise<UserRow | null>;
  updateUserPassword(userId: string, passwordHash: string): Promise<void>;
  // Sessões
  createSession(input: { id: string; userId: string; tokenHash: string; csrfToken: string; expiresAt: string }): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRow | null>;
  touchSession(id: string, expiresAt: string): Promise<void>;
  revokeSession(id: string): Promise<void>;
  revokeAllSessionsForUser(userId: string, exceptId?: string): Promise<void>;
  deleteExpiredSessions(): Promise<number>;
  // Tentativas de login (bloqueio progressivo por conta)
  getLoginAttempt(email: string): Promise<LoginAttemptRow | null>;
  recordFailedLogin(email: string, lockedUntil: string | null): Promise<void>;
  clearLoginAttempts(email: string): Promise<void>;
  // Perfil do MEI
  getProfile(userId: string): Promise<MeiProfileRow | null>;
  upsertProfile(input: {
    userId: string;
    businessName: string;
    cnpj: string | null;
    activityType: string;
    dasValueCents: number;
    simplesCeilingCents: number;
    openedOn: string | null;
  }): Promise<MeiProfileRow>;
  // Lançamentos
  createTransaction(input: {
    id: string;
    userId: string;
    kind: 'receita' | 'despesa';
    description: string;
    category: string;
    amountCents: number;
    occurredOn: string;
  }): Promise<TransactionRow>;
  /** Importação em lote idempotente: ids determinísticos, duplicados ignorados. Devolve quantos entraram. */
  createTransactionsBatch(inputs: Array<{
    id: string;
    userId: string;
    kind: 'receita' | 'despesa';
    description: string;
    category: string;
    amountCents: number;
    occurredOn: string;
  }>): Promise<number>;
  listTransactions(userId: string, filter: { year?: number; month?: number; kind?: string; limit?: number; offset?: number }): Promise<TransactionRow[]>;
  countTransactions(userId: string, filter: { year?: number; month?: number; kind?: string }): Promise<number>;
  findTransaction(userId: string, id: string): Promise<TransactionRow | null>;
  updateTransaction(userId: string, id: string, patch: { kind: 'receita' | 'despesa'; description: string; category: string; amountCents: number; occurredOn: string }): Promise<TransactionRow | null>;
  deleteTransaction(userId: string, id: string): Promise<boolean>;
  sumTransactionsByMonth(userId: string, year: number): Promise<Array<{ month: string; receitas: number; despesas: number }>>;
  sumRevenueYear(userId: string, year: number): Promise<number>;
  // DAS
  upsertDas(input: { id: string; userId: string; competencia: string; amountCents: number; dueOn: string }): Promise<DasRow>;
  listDas(userId: string, year: number): Promise<DasRow[]>;
  findDas(userId: string, id: string): Promise<DasRow | null>;
  markDasPaid(userId: string, id: string, paidOn: string): Promise<DasRow | null>;
  markDasOverdue(userId: string, today: string): Promise<number>;
  // Dívidas
  createDebt(input: { id: string; userId: string; origin: string; description: string; amountCents: number; dueOn: string; status: string }): Promise<DebtRow>;
  listDebts(userId: string): Promise<DebtRow[]>;
  findDebt(userId: string, id: string): Promise<DebtRow | null>;
  updateDebt(userId: string, id: string, patch: { origin: string; description: string; amountCents: number; dueOn: string; status: string }): Promise<DebtRow | null>;
  deleteDebt(userId: string, id: string): Promise<boolean>;
  sumOpenDebts(userId: string): Promise<number>;
  // Checklist
  getChecklist(userId: string): Promise<ChecklistRow[]>;
  setChecklistItem(userId: string, itemKey: string, label: string, done: boolean): Promise<ChecklistRow>;
  // Auditoria (só de acréscimo)
  audit(input: { userId: string | null; action: string; resource: string; resourceId?: string | null }): Promise<void>;
  listAudit(userId: string, limit: number): Promise<AuditRow[]>;
}
