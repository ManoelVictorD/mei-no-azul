// ESP-11, ESP-12 e ESP-14 de 29/12/2026 com duas contas reais do mesmo papel.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../server.js';
import { SqliteStore } from '../store-sqlite.js';
import { hashPassword, hashToken, newCsrfToken, newSessionToken, newSessionExpiry } from '../auth.js';
import { calcularSaude } from '../services/health.js';
import type { Store } from '../store.js';

process.env.SKIP_HIBP_CHECK = 'true';
let app: FastifyInstance;
let store: Store;

async function conta(email: string) {
  const senha = `Senha-${randomUUID()}-forte`;
  const user = await store.createUser({
    id: randomUUID(), name: 'MEI Teste', email, passwordHash: await hashPassword(senha),
  });
  const token = newSessionToken();
  const csrf = newCsrfToken();
  await store.createSession({
    id: randomUUID(), userId: user.id, tokenHash: hashToken(token),
    csrfToken: csrf, expiresAt: newSessionExpiry().toISOString(),
  });
  return {
    userId: user.id,
    leitura: { cookie: `mei_session=${token}; mei_csrf=${csrf}` },
    escrita: { cookie: `mei_session=${token}; mei_csrf=${csrf}`, 'x-csrf-token': csrf },
  };
}

beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mei-azul-2912-'));
  store = new SqliteStore(join(dir, 'teste.sqlite'));
  await store.init();
  app = buildApp({
    store,
    config: {
      port: 3000, host: '127.0.0.1', nodeEnv: 'test', databaseUrl: null,
      sqlitePath: ':memory:', seedDemo: false,
      demoEmail: 'demo@mei-no-azul.local', demoPassword: '',
    },
  });
  await app.ready();
});
afterAll(async () => { await app.close(); await store.close(); });

describe('autorizacao em nivel de objeto, duas contas', () => {
  it('divida da conta A nao e lida, editada nem apagada pela conta B', async () => {
    const a = await conta('a-2912@exemplo.com');
    const b = await conta('b-2912@exemplo.com');
    const criada = await app.inject({
      method: 'POST', url: '/v1/debts', headers: a.escrita,
      payload: { origin: 'DAS', description: 'divida da conta A', amountCents: 50000, dueOn: '2027-01-20', status: 'aberta' },
    });
    expect(criada.statusCode).toBe(201);
    const id = criada.json().id as string;
    const listaB = await app.inject({ method: 'GET', url: '/v1/debts', headers: b.leitura });
    expect(listaB.body).not.toContain(id);
    const editar = await app.inject({
      method: 'PUT', url: `/v1/debts/${id}`, headers: b.escrita,
      payload: { origin: 'DAS', description: 'tentativa da conta B', amountCents: 1, dueOn: '2027-01-20', status: 'quitada' },
    });
    expect(editar.statusCode).toBe(404);
    const apagar = await app.inject({ method: 'DELETE', url: `/v1/debts/${id}`, headers: b.escrita });
    expect(apagar.statusCode).toBe(404);
    const listaA = await app.inject({ method: 'GET', url: '/v1/debts', headers: a.leitura });
    expect(listaA.body).toContain(id);
    // Poluicao de parametro na lista: ano duplicado nao troca o escopo.
    const poluida = await app.inject({
      method: 'GET', url: '/v1/debts?year=2026&year=1999', headers: b.leitura,
    });
    expect(poluida.body).not.toContain(id);
  });
  it('corrida paralela gerando o DAS do ano nao duplica competencia', async () => {
    const c = await conta('c-2912@exemplo.com');
    await store.upsertProfile({
      userId: c.userId, businessName: 'MEI Corrida', cnpj: null,
      activityType: 'servicos', openedOn: '2026-01-10',
      dasValueCents: 7000, simplesCeilingCents: 8100000,
    });
    const respostas = await Promise.all(Array.from({ length: 8 }, () =>
      app.inject({ method: 'POST', url: '/v1/das/generate', headers: c.escrita, payload: { year: 2026 } })));
    expect(respostas.every((r) => r.statusCode < 500)).toBe(true);
    const lista = await store.listDas(c.userId, 2026);
    const competencias = lista.map((d) => d.competencia);
    expect(new Set(competencias).size).toBe(competencias.length);
  });
});

describe('caso de uso da saude e adivinhacao de erro', () => {
  it('principal em dia, alternativo sem dados e excecao de teto estourado', () => {
    const base = {
      hoje: new Date('2026-12-29T12:00:00Z'), dasDoAno: [], dividasAbertasCents: 0,
      dividasVencidasCents: 0, dividasMesAnteriorCents: null,
      faturamentoAnoCents: 100000, tetoCents: 8100000,
      receitasMesCents: 50000, despesasMesCents: 20000, mesReferencia: '2026-12',
    };
    expect(calcularSaude(base).notaGeral).not.toBeNull();
    const estourado = calcularSaude({ ...base, faturamentoAnoCents: 9000000 });
    expect(estourado.areas.find((x) => x.area === 'teto')?.status).toBe('vermelho');
    const caixaNegativo = calcularSaude({ ...base, receitasMesCents: 0, despesasMesCents: 999999 });
    expect(caixaNegativo.areas.find((x) => x.area === 'caixa')?.status).toBe('vermelho');
  });
});
