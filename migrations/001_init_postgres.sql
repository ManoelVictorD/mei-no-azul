-- mei-no-azul — esquema Postgres (produção, docker-compose).
-- Demonstração local: migrations/001_init_sqlite.sql (mesma estrutura).
-- A trilha audit_log é só de acréscimo: os triggers abaixo impedem UPDATE/DELETE.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(name) >= 2 AND char_length(name) <= 120),
  email TEXT NOT NULL UNIQUE CHECK (char_length(email) <= 254),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

CREATE TABLE IF NOT EXISTS login_attempts (
  email TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS mei_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL CHECK (char_length(business_name) >= 1 AND char_length(business_name) <= 160),
  cnpj TEXT CHECK (cnpj IS NULL OR char_length(cnpj) = 14),
  activity_type TEXT NOT NULL CHECK (activity_type IN ('comercio', 'servicos', 'misto', 'caminhoneiro')),
  das_value_cents INTEGER NOT NULL CHECK (das_value_cents > 0 AND das_value_cents <= 100000),
  simples_ceiling_cents INTEGER NOT NULL CHECK (simples_ceiling_cents > 0),
  opened_on DATE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('receita', 'despesa')),
  description TEXT NOT NULL CHECK (char_length(description) >= 1 AND char_length(description) <= 200),
  category TEXT NOT NULL CHECK (char_length(category) >= 1 AND char_length(category) <= 80),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000000),
  occurred_on DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, occurred_on);

CREATE TABLE IF NOT EXISTS das_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  competencia TEXT NOT NULL CHECK (char_length(competencia) = 7),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  due_on DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente', 'pago', 'atrasado')),
  paid_on DATE,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, competencia)
);
CREATE INDEX IF NOT EXISTS idx_das_user ON das_records(user_id, competencia);

CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK (char_length(origin) >= 1 AND char_length(origin) <= 80),
  description TEXT NOT NULL CHECK (char_length(description) >= 1 AND char_length(description) <= 200),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000000),
  due_on DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aberta', 'parcelada', 'quitada', 'vencida')),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_debts_user ON debts(user_id, due_on);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL CHECK (char_length(item_key) >= 1 AND char_length(item_key) <= 80),
  label TEXT NOT NULL CHECK (char_length(label) >= 1 AND char_length(label) <= 200),
  done BOOLEAN NOT NULL DEFAULT FALSE,
  done_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, item_key)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  resource_id TEXT,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id, created_at);

-- Trilha só de acréscimo: UPDATE e DELETE em audit_log são recusados.
CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log é só de acréscimo';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_no_update ON audit_log;
CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON audit_log
FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

DROP TRIGGER IF EXISTS trg_audit_no_delete ON audit_log;
CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
