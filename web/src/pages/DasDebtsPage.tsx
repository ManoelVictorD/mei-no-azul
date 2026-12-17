import { useCallback, useEffect, useState } from 'react';
import { api, ApiException, type DasRecord, type Debt } from '../lib/api';
import { brl, competenciaLabel, formatDateBR, parseBrlToCents } from '../lib/format';
import { StatusPill } from '../components/Gauge';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

const DEBT_STATUS: Array<{ value: Debt['status']; label: string }> = [
  { value: 'aberta', label: 'Aberta' },
  { value: 'parcelada', label: 'Parcelada' },
  { value: 'quitada', label: 'Quitada' },
  { value: 'vencida', label: 'Vencida' },
];

export function DasDebtsPage() {
  const year = new Date().getFullYear();
  const [das, setDas] = useState<DasRecord[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  const [origin, setOrigin] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueOn, setDueOn] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<Debt['status']>('aberta');
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, b] = await Promise.all([api.listDas(year), api.listDebts()]);
      setDas(d.items);
      setDebts(b.items);
      setError('');
    } catch {
      setError('Não foi possível carregar DAS e dívidas.');
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => { void load(); }, [load]);

  async function generate() {
    setGenerating(true);
    setError('');
    try {
      await api.generateDas(year);
      setNotice(`As 12 guias de ${year} foram geradas. Confira os valores com o Portal do Simples Nacional.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiException ? err.message : 'Não foi possível gerar o DAS do ano.');
    } finally {
      setGenerating(false);
    }
  }

  async function pay(record: DasRecord) {
    try {
      await api.payDas(record.id, new Date().toISOString().slice(0, 10));
      setNotice(`DAS de ${competenciaLabel(record.competencia)} marcado como pago.`);
      await load();
    } catch {
      setError('Não foi possível marcar o pagamento.');
    }
  }

  function resetDebtForm() {
    setOrigin('');
    setDescription('');
    setAmount('');
    setDueOn(new Date().toISOString().slice(0, 10));
    setStatus('aberta');
    setEditingId(null);
  }

  async function submitDebt(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const amountCents = parseBrlToCents(amount);
    if (amountCents === null) {
      setError('Valor inválido. Use o formato 1.234,56.');
      return;
    }
    try {
      if (editingId) {
        await api.updateDebt(editingId, { origin: origin.trim(), description: description.trim(), amountCents, dueOn, status });
        setNotice('Dívida atualizada.');
      } else {
        await api.createDebt({ origin: origin.trim(), description: description.trim(), amountCents, dueOn, status });
        setNotice('Dívida registrada.');
      }
      resetDebtForm();
      await load();
    } catch (err) {
      setError(err instanceof ApiException ? (err.details?.map((d) => d.mensagem).join(' ') ?? err.message) : 'Não foi possível salvar.');
    }
  }

  function startEdit(debt: Debt) {
    setEditingId(debt.id);
    setOrigin(debt.origin);
    setDescription(debt.description);
    setAmount((debt.amount_cents / 100).toFixed(2).replace('.', ','));
    setDueOn(debt.due_on);
    setStatus(debt.status);
  }

  async function removeDebt(debt: Debt) {
    if (!window.confirm(`Excluir a dívida "${debt.description}"?`)) return;
    try {
      await api.deleteDebt(debt.id);
      setNotice('Dívida excluída.');
      await load();
    } catch {
      setError('Não foi possível excluir.');
    }
  }

  const totalAberto = debts.filter((d) => d.status !== 'quitada').reduce((s, d) => s + d.amount_cents, 0);
  const atrasadas = das.filter((d) => d.status === 'atrasado').length;
  const pagas = das.filter((d) => d.status === 'pago').length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-blue-900 sm:text-3xl">DAS e dívidas</h2>
        <p className="mt-1 text-sm text-slate-600">
          O DAS vence todo dia 20, referente ao mês anterior. Os valores aqui são os que você informou no perfil — confira sempre a guia no Portal do Simples Nacional antes de pagar.
        </p>
      </div>

      {error && <ErrorState message={error} onRetry={() => { void load(); }} />}
      {loading && <LoadingState label="Carregando DAS e dívidas…" />}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</p>}

      <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-blue-900">DAS — {year}</h3>
            <p className="text-sm text-slate-600">{pagas} paga(s) · {atrasadas} em atraso · {das.length - pagas - atrasadas} pendente(s)</p>
          </div>
          <button
            type="button"
            onClick={generate}
            disabled={generating}
            className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-700/25 hover:bg-blue-800 disabled:opacity-60"
          >
            {das.length === 0 ? 'Gerar as 12 guias do ano' : 'Regerar guias do ano'}
          </button>
        </div>

        {!loading && das.length === 0 ? (
          <EmptyState message="Nenhuma guia gerada ainda. Clique em “Gerar as 12 guias do ano” — o valor vem do seu perfil (atividade e DAS informado)." />
        ) : das.length === 0 ? null : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {das.map((d) => (
              <div
                key={d.id}
                className={`rounded-2xl border p-4 ${
                  d.status === 'atrasado' ? 'border-red-200 bg-red-50' : d.status === 'pago' ? 'border-emerald-200 bg-emerald-50' : 'border-blue-100 bg-blue-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{competenciaLabel(d.competencia)}</p>
                  <StatusPill status={d.status === 'pago' ? 'verde' : d.status === 'atrasado' ? 'vermelho' : 'amarelo'} />
                </div>
                <p className="mt-1 text-lg font-extrabold text-blue-900">{brl(d.amount_cents)}</p>
                <p className="text-xs text-slate-600">
                  Vence {formatDateBR(d.due_on)}
                  {d.paid_on ? ` · pago em ${formatDateBR(d.paid_on)}` : ''}
                </p>
                {d.status !== 'pago' && (
                  <button
                    type="button"
                    onClick={() => pay(d)}
                    className="mt-3 w-full rounded-xl bg-blue-700 py-2 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    Marcar como pago
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="font-extrabold text-blue-900">{editingId ? 'Editar dívida' : 'Registrar dívida'}</h3>
          <form onSubmit={submitDebt} className="mt-4 space-y-3">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Origem</span>
              <input type="text" value={origin} onChange={(e) => setOrigin(e.target.value)} required maxLength={80} placeholder="Ex.: DAS atrasado 2025, Fornecedor" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Descrição</span>
              <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={200} placeholder="Ex.: Parcelamento em 12x" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Valor (R$)</span>
                <input type="text" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="486,30" inputMode="decimal" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Vencimento</span>
                <input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
            </div>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Situação</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as Debt['status'])} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-700">
                {DEBT_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-700/25 hover:bg-blue-800">
                {editingId ? 'Salvar alterações' : 'Registrar dívida'}
              </button>
              {editingId && (
                <button type="button" onClick={resetDebtForm} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700">Cancelar</button>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm lg:col-span-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-blue-900">Dívidas</h3>
            <p className="text-sm font-bold text-slate-700">Em aberto: <span className={totalAberto > 0 ? 'text-red-600' : 'text-emerald-600'}>{brl(totalAberto)}</span></p>
          </div>
          {!loading && debts.length === 0 ? (
            <EmptyState message="Nenhuma dívida registrada. Se tiver débito no Simples Nacional, registre aqui para o painel acompanhar — e confira o valor exato no Portal do Simples / e-CAC." />
          ) : debts.length === 0 ? null : (
            <ul className="mt-4 space-y-2">
              {debts.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{d.description}</p>
                    <p className="text-xs text-slate-500">{d.origin} · vence {formatDateBR(d.due_on)} · {DEBT_STATUS.find((s) => s.value === d.status)?.label}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`text-sm font-extrabold ${d.status === 'quitada' ? 'text-emerald-600' : 'text-red-600'}`}>{brl(d.amount_cents)}</span>
                    <button type="button" onClick={() => startEdit(d)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50">Editar</button>
                    <button type="button" onClick={() => removeDebt(d)} className="rounded-lg border border-red-200 px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50">Excluir</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
