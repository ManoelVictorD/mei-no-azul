-- mei-no-azul — esquema SQLite (demonstração local).
-- Produção: migrations/001_init_postgres.sql (mesma estrutura, dialeto Postgres).
-- A trilha audit_log é só de acréscimo: os triggers abaixo impedem UPDATE/DELETE.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) >= 2 AND length(name) <= 120),
  email TEXT NOT NULL UNIQUE CHECK (length(email) <= 254),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

CREATE TABLE IF NOT EXISTS login_attempts (
  email TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mei_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL CHECK (length(business_name) >= 1 AND length(business_name) <= 160),
  cnpj TEXT CHECK (cnpj IS NULL OR length(cnpj) = 14),
  activity_type TEXT NOT NULL CHECK (activity_type IN ('comercio', 'servicos', 'misto', 'caminhoneiro')),
  das_value_cents INTEGER NOT NULL CHECK (das_value_cents > 0 AND das_value_cents <= 100000),
  simples_ceiling_cents INTEGER NOT NULL CHECK (simples_ceiling_cents > 0),
  opened_on TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('receita', 'despesa')),
  description TEXT NOT NULL CHECK (length(description) >= 1 AND length(description) <= 200),
  category TEXT NOT NULL CHECK (length(category) >= 1 AND length(category) <= 80),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000000),
  occurred_on TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, occurred_on);

CREATE TABLE IF NOT EXISTS das_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  competencia TEXT NOT NULL CHECK (length(competencia) = 7),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  due_on TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente', 'pago', 'atrasado')),
  paid_on TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, competencia)
);
CREATE INDEX IF NOT EXISTS idx_das_user ON das_records(user_id, competencia);

CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK (length(origin) >= 1 AND length(origin) <= 80),
  description TEXT NOT NULL CHECK (length(description) >= 1 AND length(description) <= 200),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000000),
  due_on TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aberta', 'parcelada', 'quitada', 'vencida')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_debts_user ON debts(user_id, due_on);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL CHECK (length(item_key) >= 1 AND length(item_key) <= 80),
  label TEXT NOT NULL CHECK (length(label) >= 1 AND length(label) <= 200),
  done INTEGER NOT NULL DEFAULT 0,
  done_at TEXT,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, item_key)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  resource_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id, created_at);

-- Trilha só de acréscimo: UPDATE e DELETE em audit_log são recusados.
CREATE TRIGGER IF NOT EXISTS trg_audit_no_update
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log é só de acréscimo');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete
BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log é só de acréscimo');
END;
