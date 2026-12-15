import 'dotenv/config';

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  databaseUrl: string | null;
  sqlitePath: string;
  seedDemo: boolean;
  demoEmail: string;
  demoPassword: string;
}


export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const host = process.env.HOST ?? '0.0.0.0';
  const seedDemo = process.env.SEED_DEMO === 'true';
  // Fail-closed: conta de demonstração (login sem senha) nunca sobe
  // escutando fora do loopback, mesmo sem NODE_ENV=production.
  if (seedDemo && !['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error('SEED_DEMO=true exige HOST de loopback (127.0.0.1); recusando subir exposto.');
  }
  // Sem SESSION_SECRET de propósito (passada 4): as sessões são tokens
  // opacos de 256 bits gerados por sessão e guardados só como hash
  // SHA-256 no banco (ver auth.ts) — nenhum segredo assina nada, então
  // não há segredo de sessão para configurar, vazar ou girar. A
  // invalidação de sessões é por revogação no banco, não por rotação
  // de segredo (ver docs/resposta-incidente.md). Um SESSION_SECRET no
  // ambiente seria configuração morta que induziria o operador ao erro
  // no incidente ("gire o segredo" não invalidaria sessão nenhuma).
  return {
    port: Number(process.env.PORT ?? 3000),
    host,
    nodeEnv,
    databaseUrl: process.env.DATABASE_URL ?? null,
    sqlitePath: process.env.SQLITE_PATH ?? './data/mei-no-azul.sqlite',
    seedDemo,
    demoEmail: process.env.DEMO_EMAIL ?? 'demo@mei-no-azul.local',
    demoPassword: process.env.DEMO_PASSWORD ?? '',
  };
}

