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

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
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
    host: process.env.HOST ?? '0.0.0.0',
    nodeEnv,
    databaseUrl: process.env.DATABASE_URL ?? null,
    sqlitePath: process.env.SQLITE_PATH ?? './data/mei-no-azul.sqlite',
    seedDemo: process.env.SEED_DEMO === 'true',
    demoEmail: process.env.DEMO_EMAIL ?? 'demo@mei-no-azul.local',
    demoPassword: process.env.DEMO_PASSWORD ?? '',
  };
}

export function demoPasswordOrThrow(config: AppConfig): string {
  if (config.demoPassword) return config.demoPassword;
  return requiredEnv('DEMO_PASSWORD');
}
