import { useState } from 'react';
import { api, ApiException, type Me } from '../lib/api';
import { brl } from '../lib/format';

export function ProfilePage({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const profile = me.profile;
  const [businessName, setBusinessName] = useState(profile?.business_name ?? '');
  const [cnpj, setCnpj] = useState(profile?.cnpj ?? '');
  const [activityType, setActivityType] = useState(profile?.activity_type ?? 'servicos');
  const [dasValue, setDasValue] = useState(profile ? (profile.das_value_cents / 100).toFixed(2).replace('.', ',') : '86,05');
  const [ceiling, setCeiling] = useState(profile ? (profile.simples_ceiling_cents / 100).toFixed(2).replace('.', ',') : '81.000,00');
  const [openedOn, setOpenedOn] = useState(profile?.opened_on ?? '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwNotice, setPwNotice] = useState('');

  function parseMoney(raw: string): number | null {
    const cleaned = raw.trim().replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.');
    const value = Number(cleaned);
    if (!Number.isFinite(value) || value <= 0) return null;
    return Math.round(value * 100);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const dasValueCents = parseMoney(dasValue);
    const simplesCeilingCents = parseMoney(ceiling);
    if (dasValueCents === null || simplesCeilingCents === null) {
      setError('Valores inválidos. Use o formato 86,05.');
      return;
    }
    const cnpjDigits = cnpj.replace(/\D/g, '');
    if (cnpjDigits && cnpjDigits.length !== 14) {
      setError('CNPJ deve ter 14 dígitos.');
      return;
    }
    try {
      await api.saveProfile({
        businessName: businessName.trim(),
        cnpj: cnpjDigits || null,
        activityType,
        dasValueCents,
        simplesCeilingCents,
        openedOn: openedOn || null,
      });
      setNotice('Perfil salvo. O painel já recalcula a saúde com os novos valores.');
      onSaved();
    } catch (err) {
      setError(err instanceof ApiException ? (err.details?.map((d) => d.mensagem).join(' ') ?? err.message) : 'Não foi possível salvar.');
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError('');
    setPwNotice('');
    try {
      await api.changePassword(currentPassword, newPassword);
      setPwNotice('Senha alterada. Suas outras sessões foram encerradas por segurança.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(err instanceof ApiException ? err.message : 'Não foi possível alterar a senha.');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-blue-900 sm:text-3xl">Perfil do MEI</h2>
        <p className="mt-1 text-sm text-slate-600">Os dados do seu MEI alimentam o painel de saúde, o DAS do ano e os alertas do teto.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-blue-100 bg-white p-6 shadow-sm">
          <h3 className="font-extrabold text-blue-900">Dados do negócio</h3>
          <form onSubmit={save} className="mt-4 space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Nome do negócio</span>
              <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required maxLength={160} placeholder="Ex.: Doces da Ana" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">CNPJ (opcional)</span>
              <input type="text" value={cnpj} onChange={(e) => setCnpj(e.target.value.replace(/\D/g, '').slice(0, 14))} inputMode="numeric" placeholder="Somente números" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Tipo de atividade</span>
              <select value={activityType} onChange={(e) => { setActivityType(e.target.value); const v = me.das2026[e.target.value]; if (v) setDasValue((v / 100).toFixed(2).replace('.', ',')); }} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-700">
                {Object.entries(me.activityLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label} — {brl(me.das2026[value] ?? 0)}/mês</option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-slate-500">Valores do DAS 2026 (salário mínimo R$ 1.621,00). Ao trocar a atividade, o valor do DAS é preenchido com o oficial — ajuste se o seu for diferente.</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Valor do DAS (R$/mês)</span>
                <input type="text" value={dasValue} onChange={(e) => setDasValue(e.target.value)} required inputMode="decimal" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Teto anual (R$)</span>
                <input type="text" value={ceiling} onChange={(e) => setCeiling(e.target.value)} required inputMode="decimal" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
            </div>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Abertura do MEI (opcional)</span>
              <input type="date" value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{notice}</p>}
            <button type="submit" className="w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white shadow-lg shadow-blue-700/25 hover:bg-blue-800">Salvar perfil</button>
          </form>
        </section>

        <div className="space-y-4">
          <section className="rounded-3xl border border-blue-100 bg-white p-6 shadow-sm">
            <h3 className="font-extrabold text-blue-900">Sua conta</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Nome</dt><dd className="font-bold text-slate-900">{me.name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">E-mail</dt><dd className="font-bold text-slate-900">{me.email}</dd></div>
            </dl>
            <form onSubmit={changePassword} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-bold text-slate-800">Trocar a senha</h4>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Senha atual</span>
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required maxLength={128} autoComplete="current-password" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Nova senha (mínimo 12 caracteres)</span>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={12} maxLength={128} autoComplete="new-password" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
              </label>
              {pwError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{pwError}</p>}
              {pwNotice && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{pwNotice}</p>}
              <button type="submit" className="w-full rounded-xl border-2 border-blue-700 py-2.5 text-sm font-bold text-blue-700 hover:bg-blue-50">Alterar senha</button>
            </form>
          </section>

          <section className="rounded-3xl border border-blue-100 bg-blue-50 p-6">
            <h3 className="font-extrabold text-blue-900">Sobre os seus dados</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Seus dados ficam no seu servidor — nada é enviado para terceiros. Você pode pedir a exportação ou a exclusão dos seus dados a qualquer momento (LGPD): escreva para o responsável pelo projeto. O MEI no Azul não consulta os portais do governo; ele trabalha com o que você informa ou importa.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
