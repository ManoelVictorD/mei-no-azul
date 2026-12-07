import { useEffect, useState } from 'react';
import { api, ApiException } from '../lib/api';

export function LoginPage({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoAvailable, setDemoAvailable] = useState(false);

  useEffect(() => {
    api.demoAvailable().then((r) => setDemoAvailable(r.available)).catch(() => setDemoAvailable(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await api.register(name.trim(), email.trim(), password);
      }
      await api.login(email.trim(), password);
      onLoggedIn();
    } catch (err) {
      if (err instanceof ApiException) {
        setError(err.details?.map((d) => d.mensagem).join(' ') ?? err.message);
      } else {
        setError('Não foi possível conectar ao servidor. Tente de novo.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function demoLogin() {
    setError('');
    setLoading(true);
    try {
      await api.demoLogin();
      onLoggedIn();
    } catch {
      setError('A conta de demonstração não está disponível neste servidor.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md anim-subir">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-700 text-3xl font-extrabold text-white shadow-xl shadow-blue-700/30">
            M
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-blue-900">MEI no Azul</h1>
          <p className="mt-2 text-sm text-slate-600">
            A saúde financeira e fiscal do MEI em um lugar só: DAS, dívidas, teto do Simples e caixa — com alertas antes do problema virar exclusão ou dívida ativa.
          </p>
        </div>

        <div className="rounded-3xl border border-blue-100 bg-white/90 p-6 shadow-xl shadow-blue-900/10 backdrop-blur">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-blue-50 p-1">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`rounded-full py-2 text-sm font-bold transition ${mode === 'login' ? 'bg-blue-700 text-white shadow' : 'text-blue-900'}`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`rounded-full py-2 text-sm font-bold transition ${mode === 'register' ? 'bg-blue-700 text-white shadow' : 'text-blue-900'}`}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && (
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Seu nome</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  placeholder="Ex.: Ana Souza"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
                />
              </label>
            )}
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
                autoComplete="email"
                placeholder="voce@exemplo.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Senha {mode === 'register' && <span className="font-normal text-slate-500">(mínimo 12 caracteres)</span>}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'register' ? 12 : 1}
                maxLength={128}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••••••"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
              />
            </label>
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white shadow-lg shadow-blue-700/25 transition hover:bg-blue-800 disabled:opacity-60"
            >
              {loading ? 'Aguarde…' : mode === 'login' ? 'Entrar no painel' : 'Criar minha conta'}
            </button>
          </form>

          {demoAvailable && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={demoLogin}
                disabled={loading}
                className="w-full rounded-xl border-2 border-emerald-500 bg-emerald-50 py-2.5 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
              >
                Explorar com a conta de demonstração
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                Demonstração local com dados de exemplo. A conta demo só existe quando o servidor é iniciado com SEED_DEMO=true.
              </p>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
          O MEI no Azul trabalha com os dados que você informa ou importa. Ele <strong>não consulta os portais do governo</strong> (que exigem login gov.br) — o valor é ver tudo junto, com alertas, antes do problema virar exclusão do Simples ou dívida ativa.
        </p>
      </div>
    </div>
  );
}
