/**
 * Cliente da API do mei-no-azul.
 * A sessão vive em cookie HttpOnly; o token CSRF vive em cookie legível
 * por JS e volta no header `x-csrf-token` em toda mutação.
 */

export interface ApiError {
  code: string;
  message: string;
  details?: Array<{ campo: string; mensagem: string }>;
}

export class ApiException extends Error {
  status: number;
  code: string;
  details?: Array<{ campo: string; mensagem: string }>;

  constructor(status: number, error: ApiError) {
    super(error.message);
    this.status = status;
    this.code = error.code;
    this.details = error.details;
  }
}

function getCsrfToken(): string {
  const match = /(?:^|; )mei_csrf=([^;]*)/.exec(document.cookie);
  return match ? decodeURIComponent(match[1] ?? '') : '';
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes((init.method ?? 'GET').toUpperCase())) {
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;
  }
  const res = await fetch(path, { ...init, headers, credentials: 'same-origin' });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = (data as { error?: ApiError } | null)?.error ?? { code: 'REQUEST_ERROR', message: 'Não foi possível completar a requisição.' };
    throw new ApiException(res.status, err);
  }
  return data as T;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  profile: MeiProfile | null;
  das2026: Record<string, number>;
  activityLabels: Record<string, string>;
  simplesCeilingCents: number;
}

export interface MeiProfile {
  user_id: string;
  business_name: string;
  cnpj: string | null;
  activity_type: string;
  das_value_cents: number;
  simples_ceiling_cents: number;
  opened_on: string | null;
}

export interface AreaSaude {
  area: 'das' | 'dividas' | 'teto' | 'caixa';
  titulo: string;
  status: 'verde' | 'amarelo' | 'vermelho' | 'sem-dados';
  nota: number | null;
  detalhe: string;
  valor: string;
}

export interface Alerta {
  kind: string;
  severidade: 'info' | 'atencao' | 'critico';
  titulo: string;
  mensagem: string;
}

export interface HealthData {
  profile: MeiProfile | null;
  health: {
    notaGeral: number | null;
    statusGeral: 'verde' | 'amarelo' | 'vermelho' | 'sem-dados';
    areas: AreaSaude[];
    alertas: Alerta[];
    resumo: {
      faturamentoAnoCents: number;
      tetoCents: number;
      percentualTeto: number;
      margemTetoCents: number;
      caixaMesCents: number;
      dividasAbertasCents: number;
      dasAtrasados: number;
      dasPendentes: number;
    };
  } | null;
  series: Array<{ month: string; label: string; receitas: number; despesas: number; faturamentoAcumulado: number; teto: number }>;
  month: string;
}

export interface Transaction {
  id: string;
  kind: 'receita' | 'despesa';
  description: string;
  category: string;
  amount_cents: number;
  occurred_on: string;
  created_at: string;
}

export interface DasRecord {
  id: string;
  competencia: string;
  amount_cents: number;
  due_on: string;
  status: 'pendente' | 'pago' | 'atrasado';
  paid_on: string | null;
}

export interface Debt {
  id: string;
  origin: string;
  description: string;
  amount_cents: number;
  due_on: string;
  status: 'aberta' | 'parcelada' | 'quitada' | 'vencida';
}

export interface ChecklistItem {
  key: string;
  label: string;
  done: boolean;
  doneAt: string | null;
}

export const api = {
  demoAvailable: () => request<{ available: boolean }>('/v1/demo-available'),
  register: (name: string, email: string, password: string) =>
    request<{ id: string; name: string; email: string }>('/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ id: string; name: string; email: string }>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  demoLogin: () =>
    request<{ id: string; name: string; email: string }>('/v1/auth/demo-login', { method: 'POST' }),
  logout: () => request<{ ok: boolean }>('/v1/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  session: () => request<{ authenticated: boolean }>('/v1/session'),
  me: () => request<Me>('/v1/me'),
  saveProfile: (profile: {
    businessName: string;
    cnpj: string | null;
    activityType: string;
    dasValueCents: number;
    simplesCeilingCents: number;
    openedOn: string | null;
  }) =>
    request<MeiProfile>('/v1/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  health: (year: number, month: number) => request<HealthData>(`/v1/health?year=${year}&month=${month}`),
  listTransactions: (params: { year?: number; month?: number; kind?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, String(v));
    return request<{ items: Transaction[]; total: number }>(`/v1/transactions?${q.toString()}`);
  },
  createTransaction: (tx: { kind: string; description: string; category: string; amountCents: number; occurredOn: string }) =>
    request<Transaction>('/v1/transactions', { method: 'POST', body: JSON.stringify(tx) }),
  updateTransaction: (id: string, tx: { kind: string; description: string; category: string; amountCents: number; occurredOn: string }) =>
    request<Transaction>(`/v1/transactions/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(tx) }),
  deleteTransaction: (id: string) =>
    request<{ ok: boolean }>(`/v1/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  importCsv: (csv: string) =>
    request<{ imported: number; skipped: number; errors: Array<{ line: number; reason: string }> }>('/v1/transactions/import', {
      method: 'POST',
      body: JSON.stringify({ csv }),
    }),
  listDas: (year: number) => request<{ items: DasRecord[]; year: number }>(`/v1/das?year=${year}`),
  generateDas: (year: number) =>
    request<{ items: DasRecord[] }>('/v1/das/generate', { method: 'POST', body: JSON.stringify({ year }) }),
  payDas: (id: string, paidOn: string) =>
    request<DasRecord>(`/v1/das/${encodeURIComponent(id)}/pay`, { method: 'POST', body: JSON.stringify({ paidOn }) }),
  listDebts: () => request<{ items: Debt[] }>('/v1/debts'),
  createDebt: (debt: { origin: string; description: string; amountCents: number; dueOn: string; status: string }) =>
    request<Debt>('/v1/debts', { method: 'POST', body: JSON.stringify(debt) }),
  updateDebt: (id: string, debt: { origin: string; description: string; amountCents: number; dueOn: string; status: string }) =>
    request<Debt>(`/v1/debts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(debt) }),
  deleteDebt: (id: string) => request<{ ok: boolean }>(`/v1/debts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  checklist: () => request<{ items: ChecklistItem[]; done: number; total: number }>('/v1/checklist'),
  setChecklist: (itemKey: string, label: string, done: boolean) =>
    request<ChecklistItem>('/v1/checklist', { method: 'PUT', body: JSON.stringify({ itemKey, label, done }) }),
};
