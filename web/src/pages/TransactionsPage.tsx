import { useCallback, useEffect, useState } from 'react';
import { api, ApiException, type Transaction } from '../lib/api';
import { brl, formatDateBR, parseBrlToCents } from '../lib/format';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

const CATEGORIES = ['Vendas', 'Serviços', 'Insumos', 'Aluguel', 'Operacional', 'Transporte', 'Impostos', 'Pessoal', 'Outros'];

export function TransactionsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [kind, setKind] = useState<'receita' | 'despesa' | ''>('');
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const [formKind, setFormKind] = useState<'receita' | 'despesa'>('receita');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Vendas');
  const [amount, setAmount] = useState('');
  const [occurredOn, setOccurredOn] = useState(new Date().toISOString().slice(0, 10));
  const [editingId, setEditingId] = useState<string | null>(null);

  const [csvText, setCsvText] = useState('');
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number; errors: Array<{ line: number; reason: string }> } | null>(null);
  const [showImport, setShowImport] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listTransactions({ year, month, kind: kind || undefined, limit: 200 });
      setItems(data.items);
      setTotal(data.total);
      setError('');
    } catch {
      setError('Não foi possível carregar os lançamentos.');
    } finally {
      setLoading(false);
    }
  }, [year, month, kind]);

  useEffect(() => { void load(); }, [load]);

  function resetForm() {
    setDescription('');
    setCategory('Vendas');
    setAmount('');
    setOccurredOn(new Date().toISOString().slice(0, 10));
    setEditingId(null);
    setFormKind('receita');
  }

  async function submit(e: React.FormEvent) {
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
        await api.updateTransaction(editingId, { kind: formKind, description: description.trim(), category, amountCents, occurredOn });
        setNotice('Lançamento atualizado.');
      } else {
        await api.createTransaction({ kind: formKind, description: description.trim(), category, amountCents, occurredOn });
        setNotice('Lançamento registrado.');
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof ApiException ? (err.details?.map((d) => d.mensagem).join(' ') ?? err.message) : 'Não foi possível salvar.');
    }
  }

  function startEdit(tx: Transaction) {
    setEditingId(tx.id);
    setFormKind(tx.kind);
    setDescription(tx.description);
    setCategory(tx.category);
    setAmount((tx.amount_cents / 100).toFixed(2).replace('.', ','));
    setOccurredOn(tx.occurred_on);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(tx: Transaction) {
    if (!window.confirm(`Excluir o lançamento "${tx.description}"?`)) return;
    try {
      await api.deleteTransaction(tx.id);
      setNotice('Lançamento excluído.');
      await load();
    } catch {
      setError('Não foi possível excluir.');
    }
  }

  async function importCsv(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setImportResult(null);
    try {
      const result = await api.importCsv(csvText);
      setImportResult(result);
      setNotice(`${result.imported} lançamento(s) importado(s).`);
      setCsvText('');
      await load();
    } catch (err) {
      setError(err instanceof ApiException ? err.message : 'Não foi possível importar.');
    }
  }

  const receitas = items.filter((i) => i.kind === 'receita').reduce((s, i) => s + i.amount_cents, 0);
  const despesas = items.filter((i) => i.kind === 'despesa').reduce((s, i) => s + i.amount_cents, 0);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-blue-900 sm:text-3xl">Lançamentos</h2>
        <p className="mt-1 text-sm text-slate-600">Receitas e despesas do MEI — registre à mão ou importe o CSV do banco/extrato.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="font-extrabold text-blue-900">{editingId ? 'Editar lançamento' : 'Novo lançamento'}</h3>
          <form onSubmit={submit} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-blue-50 p-1">
              <button type="button" onClick={() => setFormKind('receita')} className={`rounded-full py-2 text-sm font-bold ${formKind === 'receita' ? 'bg-emerald-500 text-white shadow' : 'text-slate-700'}`}>Receita</button>
              <button type="button" onClick={() => setFormKind('despesa')} className={`rounded-full py-2 text-sm font-bold ${formKind === 'despesa' ? 'bg-blue-700 text-white shadow' : 'text-slate-700'}`}>Despesa</button>
            </div>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Descrição</span>
              <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={200} placeholder="Ex.: Venda de bolos de festa" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Categoria</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-700">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Valor (R$)</span>
                <input type="text" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="1.234,56" inputMode="decimal" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
            </div>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Data</span>
              <input type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{notice}</p>}
            <div className="flex gap-2">
              <button type="submit" className="flex-1 rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-700/25 hover:bg-blue-800">
                {editingId ? 'Salvar alterações' : 'Registrar'}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700">Cancelar</button>
              )}
            </div>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setShowImport((v) => !v)} className="text-sm font-bold text-emerald-700 underline-offset-2 hover:underline">
              {showImport ? 'Fechar importação de CSV' : 'Importar CSV do banco/extrato'}
            </button>
            {showImport && (
              <form onSubmit={importCsv} className="mt-3 space-y-3">
                <p className="text-xs leading-relaxed text-slate-500">
                  Cabeçalho esperado: <code className="rounded bg-blue-50 px-1 py-0.5">data;tipo;descricao;categoria;valor</code> — data em AAAA-MM-DD ou DD/MM/AAAA, tipo receita ou despesa, valor como 1.234,56. Linhas inválidas são listadas e não quebram o resto.
                </p>
                <textarea
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  rows={6}
                  placeholder={'data;tipo;descricao;categoria;valor\n2026-12-05;receita;Venda de bolos;Vendas;1.234,56'}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-xs outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
                />
                <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-700">Importar</button>
                {importResult && (
                  <div className="rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-900">
                    <p><strong>{importResult.imported}</strong> importado(s), <strong>{importResult.skipped}</strong> com erro.</p>
                    {importResult.errors.length > 0 && (
                      <ul className="mt-1 list-disc pl-5 text-xs">
                        {importResult.errors.slice(0, 10).map((e) => <li key={e.line}>Linha {e.line}: {e.reason}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </form>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-extrabold text-blue-900">Movimento do mês</h3>
            <div className="flex items-center gap-2">
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold outline-none focus:border-blue-700">
                {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{new Date(year, i, 1).toLocaleDateString('pt-BR', { month: 'long' })}</option>)}
              </select>
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold outline-none focus:border-blue-700">
                {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select value={kind} onChange={(e) => setKind(e.target.value as 'receita' | 'despesa' | '')} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold outline-none focus:border-blue-700">
                <option value="">Todos</option>
                <option value="receita">Receitas</option>
                <option value="despesa">Despesas</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-emerald-50 px-2 py-3">
              <p className="text-xs font-semibold text-emerald-700">Receitas</p>
              <p className="text-base font-extrabold text-emerald-800">{brl(receitas)}</p>
            </div>
            <div className="rounded-2xl bg-blue-50 px-2 py-3">
              <p className="text-xs font-semibold text-blue-700">Despesas</p>
              <p className="text-base font-extrabold text-blue-800">{brl(despesas)}</p>
            </div>
            <div className={`rounded-2xl px-2 py-3 ${receitas - despesas >= 0 ? 'bg-emerald-50' : 'bg-red-50'}`}>
              <p className="text-xs font-semibold text-slate-600">Caixa do mês</p>
              <p className={`text-base font-extrabold ${receitas - despesas >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>{brl(receitas - despesas)}</p>
            </div>
          </div>

          {loading ? (
            <div className="mt-6"><LoadingState label="Carregando lançamentos…" /></div>
          ) : error && items.length === 0 ? (
            <div className="mt-6"><ErrorState message={error} onRetry={() => { void load(); }} /></div>
          ) : items.length === 0 ? (
            <EmptyState message="Nenhum lançamento neste filtro. Registre o primeiro ao lado — ou importe o CSV do seu banco." />
          ) : (
            <ul className="mt-4 space-y-2">
              {items.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{tx.description}</p>
                    <p className="text-xs text-slate-500">{tx.category} · {formatDateBR(tx.occurred_on)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`text-sm font-extrabold ${tx.kind === 'receita' ? 'text-emerald-600' : 'text-blue-700'}`}>
                      {tx.kind === 'receita' ? '+' : '−'} {brl(tx.amount_cents)}
                    </span>
                    <button type="button" onClick={() => startEdit(tx)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50">Editar</button>
                    <button type="button" onClick={() => remove(tx)} className="rounded-lg border border-red-200 px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50">Excluir</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-slate-500">{total} lançamento(s) no filtro.</p>
        </section>
      </div>
    </div>
  );
}
