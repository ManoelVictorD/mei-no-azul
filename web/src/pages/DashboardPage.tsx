import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type AreaSaude, type HealthData, type Me } from '../lib/api';
import { brl } from '../lib/format';
import { HealthGauge, StatusPill, statusColor } from '../components/Gauge';
import { MonthlyChart } from '../components/MonthlyChart';

const AREA_ICONS: Record<AreaSaude['area'], string> = {
  das: '🧾',
  dividas: '⚠️',
  teto: '📊',
  caixa: '💰',
};

const AREA_ROUTES: Record<AreaSaude['area'], string> = {
  das: '/das',
  dividas: '/das',
  teto: '/lancamentos',
  caixa: '/lancamentos',
};

function AreaCard({ area, index }: { area: AreaSaude; index: number }) {
  const [open, setOpen] = useState(false);
  const color = statusColor(area.status);
  return (
    <article
      className={`anim-subir-${index + 1} rounded-3xl border bg-white p-5 shadow-sm transition hover:shadow-lg ${
        area.status === 'vermelho' ? 'border-red-200' : area.status === 'amarelo' ? 'border-amber-200' : 'border-blue-100'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-xl" style={{ backgroundColor: `${color}1a` }}>
          {AREA_ICONS[area.area]}
        </span>
        <StatusPill status={area.status} />
      </div>
      <h3 className="mt-3 text-base font-bold text-blue-900">{area.titulo}</h3>
      <p className="mt-1 text-lg font-extrabold text-slate-900">{area.valor}</p>
      <p className={`mt-1 text-sm leading-snug text-slate-600 ${open ? '' : 'line-clamp-2'}`}>{area.detalhe}</p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-xs font-bold text-blue-700 underline-offset-2 hover:underline"
        >
          {open ? 'Ver menos' : 'Ver detalhes'}
        </button>
        <Link to={AREA_ROUTES[area.area]} className="text-xs font-bold text-emerald-700 underline-offset-2 hover:underline">
          Abrir {area.titulo === 'DAS' || area.titulo === 'Dívidas' ? 'DAS e dívidas' : 'Lançamentos'} →
        </Link>
      </div>
    </article>
  );
}

export function DashboardPage({ me, onNeedProfile }: { me: Me; onNeedProfile: () => void }) {
  const [data, setData] = useState<HealthData | null>(null);
  const [error, setError] = useState('');
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  useEffect(() => {
    let alive = true;
    api.health(year, month)
      .then((d) => { if (alive) setData(d); })
      .catch(() => { if (alive) setError('Não foi possível carregar o painel. Recarregue a página.'); });
    return () => { alive = false; };
  }, [year, month]);

  if (error) {
    return <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>;
  }
  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-blue-100" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-3xl bg-white/70" />
          <div className="h-72 animate-pulse rounded-3xl bg-white/70 lg:col-span-2" />
        </div>
      </div>
    );
  }
  if (!data.profile || !data.health) {
    return (
      <div className="anim-subir mx-auto max-w-2xl rounded-3xl border border-blue-100 bg-white p-8 text-center shadow-xl shadow-blue-900/10">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-700 text-3xl text-white">👋</div>
        <h2 className="text-2xl font-extrabold text-blue-900">Olá, {me.name.split(' ')[0]}! Vamos colocar seu MEI no azul?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          Falta só o perfil do seu MEI: nome do negócio, tipo de atividade e o valor do seu DAS. Com isso, o painel calcula a saúde, gera as guias do ano e começa os alertas.
        </p>
        <button
          type="button"
          onClick={onNeedProfile}
          className="mt-6 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-700/25 transition hover:bg-blue-800"
        >
          Completar o perfil do MEI
        </button>
      </div>
    );
  }

  const { health, series } = data;
  const monthName = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const criticos = health.alertas.filter((a) => a.severidade === 'critico');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 anim-subir">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-blue-900 sm:text-3xl">
            Painel de saúde — {data.profile.business_name}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {monthName[0]?.toUpperCase()}{monthName.slice(1)} · faturamento no ano: <strong className="text-blue-900">{brl(health.resumo.faturamentoAnoCents)}</strong> de {brl(health.resumo.tetoCents)} do teto
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">
            Mês
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold text-slate-800 outline-none focus:border-blue-700"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(year, i, 1).toLocaleDateString('pt-BR', { month: 'long' })}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Ano
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold text-slate-800 outline-none focus:border-blue-700"
            >
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {criticos.length > 0 && (
        <div role="alert" className="anim-subir rounded-3xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <p className="text-sm font-extrabold text-red-800">🚨 {criticos.length} alerta(s) crítico(s) — resolva primeiro:</p>
          <ul className="mt-2 space-y-1">
            {criticos.map((a) => (
              <li key={a.kind} className="text-sm text-red-700"><strong>{a.titulo}:</strong> {a.mensagem}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="anim-subir rounded-3xl border border-blue-100 bg-gradient-to-b from-white to-blue-50 p-5 shadow-sm">
          <h3 className="text-center text-sm font-bold uppercase tracking-widest text-slate-500">Saúde geral do MEI</h3>
          <HealthGauge nota={health.notaGeral} status={health.statusGeral} />
          <p className="mt-2 text-center text-xs leading-relaxed text-slate-500">
            A nota é a média das quatro áreas. Sem dados em uma área, ela não entra na média — o painel nunca inventa saúde.
          </p>
        </section>

        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-extrabold text-blue-900">Semáforo por área</h3>
            <span className="text-xs text-slate-500">Toque num cartão para ver o detalhe</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {health.areas.map((area, i) => (
              <AreaCard key={area.area} area={area} index={i} />
            ))}
          </div>
        </section>
      </div>

      {health.alertas.length > 0 && (
        <section className="anim-subir-2 rounded-3xl border border-blue-100 bg-white p-5 shadow-sm">
          <h3 className="text-base font-extrabold text-blue-900">Alertas</h3>
          <ul className="mt-3 space-y-2">
            {health.alertas.map((a) => (
              <li
                key={a.kind}
                className={`flex gap-3 rounded-2xl border px-4 py-3 text-sm ${
                  a.severidade === 'critico' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <span className="text-base">{a.severidade === 'critico' ? '🔴' : '🟡'}</span>
                <span><strong>{a.titulo}:</strong> {a.mensagem}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="anim-subir-3 rounded-3xl border border-blue-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-extrabold text-blue-900">Evolução mês a mês — {year}</h3>
          <p className="text-xs text-slate-500">
            Faturamento acumulado: <strong className="text-blue-900">{brl(health.resumo.faturamentoAnoCents)}</strong> · margem até o teto: <strong className="text-emerald-700">{brl(health.resumo.margemTetoCents)}</strong>
          </p>
        </div>
        <div className="mt-3">
          <MonthlyChart series={series} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Link to="/lancamentos" className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-lg">
          <p className="text-2xl">🧾</p>
          <h4 className="mt-2 font-bold text-blue-900">Lançar receita ou despesa</h4>
          <p className="text-sm text-slate-600">Registre o movimento do mês ou importe um CSV do banco.</p>
        </Link>
        <Link to="/das" className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-lg">
          <p className="text-2xl">📅</p>
          <h4 className="mt-2 font-bold text-blue-900">DAS e dívidas</h4>
          <p className="text-sm text-slate-600">As 12 guias do ano e as dívidas em aberto, num lugar só.</p>
        </Link>
        <Link to="/checklist" className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-lg">
          <p className="text-2xl">✅</p>
          <h4 className="mt-2 font-bold text-blue-900">Checklist de regularização</h4>
          <p className="text-sm text-slate-600">O passo a passo para deixar o MEI regular, item por item.</p>
        </Link>
      </section>
    </div>
  );
}
