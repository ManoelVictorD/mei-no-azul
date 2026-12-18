/**
 * Seed de demonstração — SOMENTE local, nunca em produção.
 *
 * Cria a conta demo (quando SEED_DEMO=true) e popula com dados de exemplo
 * realistas: perfil do MEI, 12 meses de DAS, lançamentos do ano, dívidas e
 * checklist parcial — para o painel abrir já mostrando a experiência
 * completa.
 *
 * Uso:
 *   SEED_DEMO=true DEMO_EMAIL=demo@mei-no-azul.local DEMO_PASSWORD='<senha-forte>' npm run seed
 *
 * A senha da demo NUNCA vai para o repositório: vem de variável de ambiente.
 * Se DEMO_PASSWORD não for informada, o script gera uma aleatória e a
 * imprime no console (anote — ela não fica salva em lugar nenhum).
 */

import 'dotenv/config';
import { randomUUID, randomBytes } from 'node:crypto';
import { isProductionEnv, loadConfig } from '../config.js';
import { SqliteStore } from '../store-sqlite.js';
import { PostgresStore } from '../store-pg.js';
import { hashPassword } from '../auth.js';
import { CHECKLIST_PADRAO } from '../constants.js';

function money(reais: number): number {
  return Math.round(reais * 100);
}

async function main(): Promise<void> {
  const config = loadConfig();
  if (isProductionEnv(config.nodeEnv)) {
    throw new Error('Seed bloqueado em produção.');
  }
  if (!config.seedDemo) {
    throw new Error('Defina SEED_DEMO=true para rodar o seed de demonstração.');
  }
  const demoPassword = config.demoPassword || randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 16);
  const store = config.databaseUrl ? new PostgresStore(config.databaseUrl) : new SqliteStore(config.sqlitePath);
  await store.init();

  let user = await store.findUserByEmail(config.demoEmail);
  if (!user) {
    user = await store.createUser({
      id: randomUUID(),
      name: 'MEI Demonstração',
      email: config.demoEmail,
      passwordHash: await hashPassword(demoPassword),
    });
    console.log(`Conta demo criada: ${config.demoEmail}`);
  } else {
    console.log(`Conta demo já existe: ${config.demoEmail} (senha não alterada)`);
  }

  const existingProfile = await store.getProfile(user.id);
  if (!existingProfile) {
    await store.upsertProfile({
      userId: user.id,
      businessName: 'Doces da Ana — MEI',
      cnpj: null,
      activityType: 'servicos',
      dasValueCents: 8605,
      simplesCeilingCents: 8_100_000,
      openedOn: '2024-03-15',
    });
  }

  // DAS do ano corrente: jan–nov pagos, dez pendente (vence dia 20).
  const year = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  for (let m = 1; m <= 12; m++) {
    const competencia = `${year}-${String(m).padStart(2, '0')}`;
    const due = new Date(Date.UTC(year, m, 20)).toISOString().slice(0, 10);
    const record = await store.upsertDas({
      id: randomUUID(),
      userId: user.id,
      competencia,
      amountCents: 8605,
      dueOn: due,
    });
    if (m < currentMonth && record.status === 'pendente') {
      await store.markDasPaid(user.id, record.id, due);
    }
  }

  // Lançamentos do ano: receitas crescendo, despesas realistas.
  const existingCount = await store.countTransactions(user.id, { year });
  if (existingCount === 0) {
    const receitasPorMes = [3200, 3500, 3800, 3700, 4000, 4300, 4500, 4700, 4600, 4900, 5100, 5300];
    const despesasFixas: Array<[string, string, number]> = [
      ['Aluguel da cozinha', 'Moradia/estrutura', 900],
      ['Gás e energia', 'Insumos', 320],
      ['Internet e telefone', 'Operacional', 129.9],
      ['Embalagens', 'Insumos', 280],
    ];
    for (let m = 1; m <= 12; m++) {
      const ym = `${year}-${String(m).padStart(2, '0')}`;
      await store.createTransaction({
        id: randomUUID(),
        userId: user.id,
        kind: 'receita',
        description: `Vendas do mês — encomendas e pronta entrega`,
        category: 'Vendas',
        amountCents: money(receitasPorMes[m - 1] ?? 5000),
        occurredOn: `${ym}-15`,
      });
      await store.createTransaction({
        id: randomUUID(),
        userId: user.id,
        kind: 'receita',
        description: 'Bolos de festa — encomenda',
        category: 'Vendas',
        amountCents: money(600 + m * 10),
        occurredOn: `${ym}-22`,
      });
      for (const [desc, cat, valor] of despesasFixas) {
        await store.createTransaction({
          id: randomUUID(),
          userId: user.id,
          kind: 'despesa',
          description: desc,
          category: cat,
          amountCents: money(valor),
          occurredOn: `${ym}-05`,
        });
      }
      await store.createTransaction({
        id: randomUUID(),
        userId: user.id,
        kind: 'despesa',
        description: 'Ingredientes — compras do mês',
        category: 'Insumos',
        amountCents: money(950 + m * 15),
        occurredOn: `${ym}-10`,
      });
    }
  }

  // Dívidas: uma aberta (parcelamento) e uma quitada.
  const existingDebts = await store.listDebts(user.id);
  if (existingDebts.length === 0) {
    await store.createDebt({
      id: randomUUID(),
      userId: user.id,
      origin: 'DAS atrasado 2025',
      description: 'Parcelamento de DAS em atraso (2025) — 12 parcelas',
      amountCents: money(486.30),
      dueOn: `${year}-12-20`,
      status: 'parcelada',
    });
    await store.createDebt({
      id: randomUUID(),
      userId: user.id,
      origin: 'Fornecedor',
      description: 'Compra de embalagens — quitada em novembro',
      amountCents: money(320),
      dueOn: `${year}-11-10`,
      status: 'quitada',
    });
  }

  // Checklist: metade feito.
  const checklist = await store.getChecklist(user.id);
  if (checklist.length === 0) {
    for (const item of CHECKLIST_PADRAO.slice(0, 5)) {
      await store.setChecklistItem(user.id, item.key, item.label, true);
    }
  }

  console.log(`Seed concluído. Login demo: ${config.demoEmail} / ${config.demoPassword ? '(senha definida por DEMO_PASSWORD)' : demoPassword}`);
  await store.close();
}

main().catch((error: unknown) => {
  console.error('Falha no seed.', error instanceof Error ? error.message : error);
  process.exit(1);
});
