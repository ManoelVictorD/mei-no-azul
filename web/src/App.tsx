import { useCallback, useEffect, useState } from 'react';
import { HashRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, type Me } from './lib/api';
import { Background } from './components/Background';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { DasDebtsPage } from './pages/DasDebtsPage';
import { ChecklistPage } from './pages/ChecklistPage';
import { ProfilePage } from './pages/ProfilePage';

const NAV = [
  { to: '/', label: 'Painel', icon: '🏠' },
  { to: '/lancamentos', label: 'Lançamentos', icon: '🧾' },
  { to: '/das', label: 'DAS e dívidas', icon: '📅' },
  { to: '/checklist', label: 'Checklist', icon: '✅' },
  { to: '/perfil', label: 'Perfil', icon: '👤' },
];

const TITULOS_POR_ROTA: Record<string, string> = {
  '/': 'Painel: MEI no Azul, saúde do MEI em um lugar só',
  '/lancamentos': 'Lançamentos: MEI no Azul',
  '/das': 'DAS e dívidas: MEI no Azul',
  '/checklist': 'Checklist: MEI no Azul',
  '/perfil': 'Perfil: MEI no Azul',
};

function Layout({ me, onLogout, children }: { me: Me; onLogout: () => void; children: React.ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITULOS_POR_ROTA[pathname] ?? TITULOS_POR_ROTA['/'];
  }, [pathname]);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-blue-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-700 text-lg font-extrabold text-white shadow-lg shadow-blue-700/30">M</span>
            <span className="leading-tight">
              <h1 className="block text-lg font-extrabold tracking-tight text-blue-900">MEI no Azul</h1>
              <span className="block text-[11px] font-semibold text-emerald-700">DAS · dívidas · teto · caixa</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-semibold text-slate-600 sm:block">
              Olá, <strong className="text-blue-900">{me.name.split(' ')[0]}</strong>
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
            >
              Sair
            </button>
          </div>
        </div>
        <nav className="mx-auto max-w-6xl overflow-x-auto px-4 pb-2" aria-label="Navegação principal">
          <div className="flex gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold transition ${
                    isActive ? 'bg-blue-700 text-white shadow' : 'text-slate-600 hover:bg-blue-50 hover:text-blue-900'
                  }`
                }
              >
                {item.icon} {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 pt-2">
        <div className="rounded-3xl border border-blue-100 bg-white/70 px-5 py-4 text-xs leading-relaxed text-slate-500">
          <p>
            <strong className="text-blue-900">MEI no Azul</strong>, a saúde financeira e fiscal do MEI em um lugar só.
            O app trabalha com os dados que você informa ou importa e <strong>não consulta os portais do governo</strong> (que exigem login gov.br).
            Confira sempre os valores e vencimentos no Portal do Simples Nacional e, em caso de dúvida, fale com o seu contador.
            Valores do DAS 2026: comércio/indústria R$ 82,05 · serviços R$ 86,05 · comércio e serviços R$ 87,05 · teto anual R$ 81.000,00.
          </p>
        </div>
      </footer>
    </div>
  );
}

function Shell() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileVersion, setProfileVersion] = useState(0);
  const navigate = useNavigate();

  const refreshMe = useCallback(async () => {
    try {
      const sessao = await api.session();
      if (!sessao.authenticated) { setMe(null); return; }
      const data = await api.me();
      setMe(data);
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refreshMe(); }, [refreshMe, profileVersion]);

  useEffect(() => {
    if (!loading && !me) document.title = 'Entrar: MEI no Azul, saúde do MEI em um lugar só';
  }, [loading, me]);

  async function logout() {
    try {
      await api.logout();
    } finally {
      setMe(null);
      navigate('/');
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status" aria-busy="true" aria-label="Carregando o painel">
        <div className="text-center">
          <div className="mx-auto mb-3 h-12 w-12 animate-pulse rounded-3xl bg-blue-700" />
          <p className="text-sm font-semibold text-slate-500">Carregando o painel…</p>
        </div>
      </div>
    );
  }

  if (!me) {
    return <LoginPage onLoggedIn={() => { void refreshMe(); }} />;
  }

  return (
    <Layout me={me} onLogout={logout}>
      <Routes>
        <Route path="/" element={<DashboardPage me={me} onNeedProfile={() => navigate('/perfil')} />} />
        <Route path="/lancamentos" element={<TransactionsPage />} />
        <Route path="/das" element={<DasDebtsPage />} />
        <Route path="/checklist" element={<ChecklistPage />} />
        <Route path="/perfil" element={<ProfilePage me={me} onSaved={() => setProfileVersion((v) => v + 1)} />} />
        <Route path="*" element={<DashboardPage me={me} onNeedProfile={() => navigate('/perfil')} />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Background />
      <Shell />
    </HashRouter>
  );
}
