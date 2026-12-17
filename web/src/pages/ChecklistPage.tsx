import { useCallback, useEffect, useState } from 'react';
import { api, type ChecklistItem } from '../lib/api';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

export function ChecklistPage() {
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.checklist();
      setItems(data.items);
      setDone(data.done);
      setTotal(data.total);
      setError('');
    } catch {
      setError('Não foi possível carregar o checklist.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggle(item: ChecklistItem) {
    try {
      await api.setChecklist(item.key, item.label, !item.done);
      await load();
    } catch {
      setError('Não foi possível atualizar o item.');
    }
  }

  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-blue-900 sm:text-3xl">Checklist de regularização</h2>
        <p className="mt-1 text-sm text-slate-600">
          O passo a passo para deixar o MEI regular — do DAS do mês à declaração anual. Marque o que já fez; o progresso fica salvo na sua conta.
        </p>
      </div>

      {error && <ErrorState message={error} onRetry={() => { void load(); }} />}
      {loading && <LoadingState label="Carregando o checklist…" />}
      {!loading && !error && items.length === 0 && (
        <EmptyState message="Nenhum item de checklist por aqui ainda. Recarregue a página para tentar de novo." />
      )}

      <section className="mx-auto max-w-2xl rounded-3xl border border-blue-100 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-blue-900">Seu progresso</h3>
          <span className="text-sm font-extrabold text-blue-900">{done} de {total} · {percent}%</span>
        </div>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-blue-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-blue-700 to-emerald-500 transition-all duration-700" style={{ width: `${percent}%` }} />
        </div>
        {percent === 100 && (
          <p className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
            🎉 Checklist completo! Seu MEI está com a casa em ordem — mantenha o ritmo mês a mês.
          </p>
        )}
        <ul className="mt-5 space-y-2">
          {items.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => toggle(item)}
                aria-pressed={item.done}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                  item.done ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                  item.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 bg-white text-transparent'
                }`}>
                  ✓
                </span>
                <span className={`text-sm font-semibold ${item.done ? 'text-emerald-800 line-through decoration-emerald-400' : 'text-slate-800'}`}>
                  {item.label}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-xs leading-relaxed text-slate-500">
          Lembrete: este checklist organiza o que fazer — ele não substitui a consulta ao Portal do Simples Nacional nem a orientação do seu contador. Em caso de dúvida sobre desenquadramento ou parcelamento, fale com o contador.
        </p>
      </section>
    </div>
  );
}
