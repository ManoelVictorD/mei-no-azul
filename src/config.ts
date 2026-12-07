import 'dotenv/config';

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  databaseUrl: string | null;
  sqlitePath: string;
  sessionSecret: string;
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
  // Em produção a sessão precisa de um segredo configurado. Em desenvolvimento
  // (demonstração local) usa-se um valor efêmero gerado na subida — nunca
  // commitado, nunca fixo no código.
  let sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    if (nodeEnv === 'production') {
      throw new Error('SESSION_SECRET é obrigatória em produção.');
    }
    sessionSecret = `dev-only-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return {
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? '0.0.0.0',
    nodeEnv,
    databaseUrl: process.env.DATABASE_URL ?? null,
    sqlitePath: process.env.SQLITE_PATH ?? './data/mei-no-azul.sqlite',
    sessionSecret,
    seedDemo: process.env.SEED_DEMO === 'true',
    demoEmail: process.env.DEMO_EMAIL ?? 'demo@mei-no-azul.local',
    demoPassword: process.env.DEMO_PASSWORD ?? '',
  };
}

export function demoPasswordOrThrow(config: AppConfig): string {
  if (config.demoPassword) return config.demoPassword;
  return requiredEnv('DEMO_PASSWORD');
}
