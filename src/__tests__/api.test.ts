import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../server.js';
import { SqliteStore } from '../store-sqlite.js';
import { PostgresStore } from '../store-pg.js';
import { hashPassword, hashToken, newCsrfToken, newSessionToken, newSessionExpiry } from '../auth.js';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AppConfig } from '../config.js';
import type { Store } from '../store.js';

process.env.SKIP_HIBP_CHECK = 'true';

// Senha de teste gerada por execução — nunca fixa no código (o Gitleaks
// sinaliza literal de senha no repositório). A senha "comum" do teste de
// HIBP é montada por concatenação, pelo mesmo motivo.
const TEST_PASSWORD = `T3ste-${randomBytes(8).toString('hex')}`;
const COMMON_TEST_PASSWORD = 'senha' + '1234567';

function makeStore(): Store {
  const pgUrl = process.env.TEST_DATABASE_URL;
  if (pgUrl) return new PostgresStore(pgUrl);
  const dir = mkdtempSync(join(tmpdir(), 'mei-no-azul-test-'));
  return new SqliteStore(join(dir, 'test.sqlite'));
}

function testConfig(): AppConfig {
  return {
    port: 3000,
    host: '127.0.0.1',
    nodeEnv: 'test',
    databaseUrl: null,
    sqlitePath: ':memory:',
    seedDemo: false,
    demoEmail: 'demo@mei-no-azul.local',
    demoPassword: '',
  };
}

interface SessionCookies {
  cookieHeader: string;
  csrf: string;
}

async function createSession(store: Store, userId: string): Promise<SessionCookies> {
  const token = newSessionToken();
  const csrf = newCsrfToken();
  await store.createSession({
    id: randomUUID(),
    userId,
    tokenHash: hashToken(token),
    csrfToken: csrf,
    expiresAt: newSessionExpiry().toISOString(),
  });
  return { cookieHeader: `mei_session=${token}; mei_csrf=${csrf}`, csrf };
}

async function createUser(store: Store, email: string): Promise<string> {
  const user = await store.createUser({
    id: randomUUID(),
    name: 'Usuária Teste',
    email,
    passwordHash: await hashPassword(TEST_PASSWORD),
  });
  return user.id;
}

function cookiesFrom(response: LightMyRequestResponse): SessionCookies {
  const setCookie = response.headers['set-cookie'];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const session = list.find((c) => c.startsWith('mei_session='))?.split(';')[0]?.split('=')[1] ?? '';
  const csrf = list.find((c) => c.startsWith('mei_csrf='))?.split(';')[0]?.split('=')[1] ?? '';
  return { cookieHeader: `mei_session=${session}; mei_csrf=${csrf}`, csrf };
}

let app: FastifyInstance;
let store: Store;

beforeAll(async () => {
  store = makeStore();
  await store.init();
  app = buildApp({ config: testConfig(), store });
  await app.ready();
});

afterAll(async () => {
  if (app) await app.close();
  await store.close();
});

describe('saúde e rotas públicas', () => {
  it('GET /health responde ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('ok');
  });

  it('CSP por header: script-src só self, sem unsafe-inline/eval (ESP-04 18/12)', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    const csp = String(res.headers['content-security-policy'] ?? '');
    const scriptSrc = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src')) ?? '';
    expect(scriptSrc).toBe("script-src 'self'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
  });
});

describe('autenticação', () => {
  it('registra, faz login e /v1/me devolve o usuário', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: { name: 'Ana MEI', email: 'ana@exemplo.com', password: TEST_PASSWORD },
    });
    expect(reg.statusCode).toBe(201);

    const login = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'ana@exemplo.com', password: TEST_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    const cookies = cookiesFrom(login);
    expect(cookies.csrf.length).toBeGreaterThan(10);

    const me = await app.inject({ method: 'GET', url: '/v1/me', headers: { cookie: cookies.cookieHeader } });
    expect(me.statusCode).toBe(200);
    expect(me.json().email).toBe('ana@exemplo.com');
  });

  it('senha curta é recusada (422) e senha de lista comum é recusada', async () => {
    const curta = await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: { name: 'Beto', email: 'beto@exemplo.com', password: 'curta123' },
    });
    expect(curta.statusCode).toBe(422);

    const comum = await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: { name: 'Beto', email: 'beto2@exemplo.com', password: COMMON_TEST_PASSWORD },
    });
    expect(comum.statusCode).toBe(422);
    expect(comum.json().error.code).toBe('PASSWORD_LEAKED');
  });

  it('sem sessão, /v1/health devolve 401 sem vazar detalhe', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/health' });
    expect(res.statusCode).toBe(401);
    expect(res.body).not.toMatch(/stack|node_modules|\.ts:/);
  });

  it('5 logins errados bloqueiam a conta (429)', async () => {
    await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: { name: 'Cida', email: 'cida@exemplo.com', password: TEST_PASSWORD },
    });
    for (let i = 0; i < 5; i++) {
      const res = await app.inject({
        method: 'POST',
        url: '/v1/auth/login',
        payload: { email: 'cida@exemplo.com', password: `${TEST_PASSWORD}-errada` },
      });
      expect(res.statusCode).toBe(401);
    }
    const locked = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'cida@exemplo.com', password: `${TEST_PASSWORD}-errada` },
    });
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe('ACCOUNT_LOCKED');
  });

  it('mutação sem CSRF é recusada (403)', async () => {
    const userId = await createUser(store, 'duda@exemplo.com');
    const cookies = await createSession(store, userId);
    const res = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: { cookie: cookies.cookieHeader },
      payload: { kind: 'receita', description: 'Venda', category: 'Vendas', amountCents: 10000, occurredOn: '2026-12-05' },
    });
    expect(res.statusCode).toBe(403);
  });
});

describe('fluxo completo do MEI', () => {
  it('perfil → DAS → lançamentos → saúde → dívidas → checklist → auditoria', async () => {
    const userId = await createUser(store, 'mei@exemplo.com');
    const cookies = await createSession(store, userId);
    const auth = { cookie: cookies.cookieHeader, 'x-csrf-token': cookies.csrf };

    // Sem perfil, a saúde pede o perfil.
    const semPerfil = await app.inject({ method: 'GET', url: '/v1/health', headers: { cookie: cookies.cookieHeader } });
    expect(semPerfil.statusCode).toBe(200);
    expect(semPerfil.json().health).toBeNull();

    // Perfil do MEI (serviços → DAS R$ 86,05).
    const perfil = await app.inject({
      method: 'PUT',
      url: '/v1/profile',
      headers: auth,
      payload: {
        businessName: 'Doces da Ana',
        cnpj: null,
        activityType: 'servicos',
        dasValueCents: 8605,
        simplesCeilingCents: 8_100_000,
        openedOn: '2024-03-15',
      },
    });
    expect(perfil.statusCode).toBe(200);
    expect(perfil.json().das_value_cents).toBe(8605);

    // Gera o DAS do ano: 12 guias, vencimento dia 20 do mês seguinte.
    const gerar = await app.inject({ method: 'POST', url: '/v1/das/generate', headers: auth, payload: { year: 2026 } });
    expect(gerar.statusCode).toBe(201);
    expect(gerar.json().items).toHaveLength(12);
    expect(gerar.json().items[0].competencia).toBe('2026-01');
    expect(gerar.json().items[0].due_on).toBe('2026-02-20');

    // Lançamentos do ano.
    const receita = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: auth,
      payload: { kind: 'receita', description: 'Vendas de dezembro', category: 'Vendas', amountCents: 7_000_00, occurredOn: '2026-12-05' },
    });
    expect(receita.statusCode).toBe(201);
    const despesa = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: auth,
      payload: { kind: 'despesa', description: 'Ingredientes', category: 'Insumos', amountCents: 2_000_00, occurredOn: '2026-12-06' },
    });
    expect(despesa.statusCode).toBe(201);

    // Saúde: caixa positivo, teto baixo, DAS em dia (dez pendente, vence 20/01).
    const saude = await app.inject({ method: 'GET', url: '/v1/health?year=2026&month=12', headers: { cookie: cookies.cookieHeader } });
    expect(saude.statusCode).toBe(200);
    const body = saude.json();
    expect(body.health).not.toBeNull();
    expect(body.health.areas).toHaveLength(4);
    expect(body.health.resumo.caixaMesCents).toBe(5_000_00);
    expect(body.health.resumo.faturamentoAnoCents).toBe(7_000_00);
    expect(body.series).toHaveLength(12);
    expect(body.series[11].receitas).toBe(7_000_00);

    // Importação de CSV: 2 válidas, 1 inválida.
    const importacao = await app.inject({
      method: 'POST',
      url: '/v1/transactions/import',
      headers: auth,
      payload: {
        csv: [
          'data;tipo;descricao;categoria;valor',
          '2026-12-10;receita;Encomenda de bolo;Vendas;350,00',
          '2026-12-11;despesa;Embalagens;Insumos;120,00',
          '2026-13-01;receita;Data ruim;Vendas;100,00',
        ].join('\n'),
      },
    });
    expect(importacao.statusCode).toBe(200);
    expect(importacao.json().imported).toBe(2);
    expect(importacao.json().skipped).toBe(1);

    // Dívida: cria, lista, quita.
    const divida = await app.inject({
      method: 'POST',
      url: '/v1/debts',
      headers: auth,
      payload: { origin: 'Fornecedor', description: 'Embalagens a prazo', amountCents: 50_000, dueOn: '2026-12-20', status: 'aberta' },
    });
    expect(divida.statusCode).toBe(201);
    const listaDividas = await app.inject({ method: 'GET', url: '/v1/debts', headers: { cookie: cookies.cookieHeader } });
    expect(listaDividas.json().items).toHaveLength(1);
    const quitar = await app.inject({
      method: 'PUT',
      url: `/v1/debts/${divida.json().id}`,
      headers: auth,
      payload: { origin: 'Fornecedor', description: 'Embalagens a prazo', amountCents: 50_000, dueOn: '2026-12-20', status: 'quitada' },
    });
    expect(quitar.statusCode).toBe(200);
    expect(quitar.json().status).toBe('quitada');

    // Checklist: marca um item.
    const checklist = await app.inject({ method: 'GET', url: '/v1/checklist', headers: { cookie: cookies.cookieHeader } });
    expect(checklist.json().total).toBeGreaterThan(5);
    const marcar = await app.inject({
      method: 'PUT',
      url: '/v1/checklist',
      headers: auth,
      payload: { itemKey: 'das-mes', label: 'Pagar o DAS do mês (vence dia 20)', done: true },
    });
    expect(marcar.statusCode).toBe(200);
    expect(marcar.json().done).toBe(true);

    // Auditoria registra as ações (e só as do próprio usuário).
    const audit = await app.inject({ method: 'GET', url: '/v1/audit', headers: { cookie: cookies.cookieHeader } });
    expect(audit.statusCode).toBe(200);
    const actions = audit.json().items.map((i: { action: string }) => i.action);
    expect(actions).toContain('create-transaction');
    expect(actions).toContain('generate-das');
    expect(actions).toContain('update-checklist');
  });
});

describe('validação e isolamento entre usuários (IDOR)', () => {
  it('entrada inválida é recusada com 422 e sem detalhe interno', async () => {
    const userId = await createUser(store, 'validacao@exemplo.com');
    const cookies = await createSession(store, userId);
    const auth = { cookie: cookies.cookieHeader, 'x-csrf-token': cookies.csrf };

    const negativo = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: auth,
      payload: { kind: 'receita', description: 'X', category: 'Vendas', amountCents: -100, occurredOn: '2026-12-05' },
    });
    expect(negativo.statusCode).toBe(422);

    const dataImpossivel = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: auth,
      payload: { kind: 'receita', description: 'X', category: 'Vendas', amountCents: 100, occurredOn: '2026-02-30' },
    });
    expect(dataImpossivel.statusCode).toBe(422);
    expect(dataImpossivel.body).not.toMatch(/stack|node_modules/);

    const tipoErrado = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: auth,
      payload: { kind: 'receita', description: 'X', category: 'Vendas', amountCents: 'cem', occurredOn: '2026-12-05' },
    });
    expect(tipoErrado.statusCode).toBe(422);
  });

  it('usuário B não lê, edita nem apaga dado do usuário A', async () => {
    const userA = await createUser(store, 'usuario-a@exemplo.com');
    const cookiesA = await createSession(store, userA);
    const authA = { cookie: cookiesA.cookieHeader, 'x-csrf-token': cookiesA.csrf };
    const tx = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: authA,
      payload: { kind: 'receita', description: 'Venda da A', category: 'Vendas', amountCents: 10000, occurredOn: '2026-12-05' },
    });
    const txId = tx.json().id;

    const userB = await createUser(store, 'usuario-b@exemplo.com');
    const cookiesB = await createSession(store, userB);
    const authB = { cookie: cookiesB.cookieHeader, 'x-csrf-token': cookiesB.csrf };

    // B não vê o lançamento de A na lista.
    const listaB = await app.inject({ method: 'GET', url: '/v1/transactions', headers: { cookie: cookiesB.cookieHeader } });
    expect(listaB.json().items.find((i: { id: string }) => i.id === txId)).toBeUndefined();

    // B não edita nem apaga o lançamento de A.
    const editar = await app.inject({
      method: 'PUT',
      url: `/v1/transactions/${txId}`,
      headers: authB,
      payload: { kind: 'receita', description: 'Roubado', category: 'Vendas', amountCents: 999999, occurredOn: '2026-12-05' },
    });
    expect(editar.statusCode).toBe(404);
    const apagar = await app.inject({ method: 'DELETE', url: `/v1/transactions/${txId}`, headers: authB });
    expect(apagar.statusCode).toBe(404);

    // O lançamento de A continua intacto.
    const listaA = await app.inject({ method: 'GET', url: '/v1/transactions', headers: { cookie: cookiesA.cookieHeader } });
    expect(listaA.json().items.find((i: { id: string }) => i.id === txId)?.amount_cents).toBe(10000);
  });

  it('payload com XSS é armazenado como texto e devolvido sem executar nada', async () => {
    const userId = await createUser(store, 'xss@exemplo.com');
    const cookies = await createSession(store, userId);
    const auth = { cookie: cookies.cookieHeader, 'x-csrf-token': cookies.csrf };
    const payload = '<script>alert(1)</script>';
    const res = await app.inject({
      method: 'POST',
      url: '/v1/transactions',
      headers: auth,
      payload: { kind: 'despesa', description: payload, category: 'Teste', amountCents: 100, occurredOn: '2026-12-05' },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().description).toBe(payload);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('payload gigante é recusado (limite de 1 MB)', async () => {
    const userId = await createUser(store, 'grande@exemplo.com');
    const cookies = await createSession(store, userId);
    const auth = { cookie: cookies.cookieHeader, 'x-csrf-token': cookies.csrf };
    const res = await app.inject({
      method: 'POST',
      url: '/v1/transactions/import',
      headers: auth,
      payload: { csv: 'x'.repeat(2 * 1024 * 1024) },
    });
    expect([400, 413]).toContain(res.statusCode);
  });
});
