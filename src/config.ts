import 'dotenv/config';

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: NodeEnv;
  databaseUrl: string | null;
  sqlitePath: string;
  seedDemo: boolean;
  demoEmail: string;
  demoPassword: string;
}

/**
 * Fail-closed de ambiente (ESP-11, 18/12/2026): NODE_ENV é allowlist
 * com apelidos canonizados — antes, produção era só o literal
 * 'production' e NODE_ENV=prod subia com cookie de sessão sem
 * Secure, checagem de senha vazada desligada e rota de seed demo
 * disponível. Valor desconhecido não sobe; sem NODE_ENV o padrão é
 * production. Toda decisão "é produção?" passa por isProductionEnv,
 * nunca por comparação com o literal.
 */
export type NodeEnv = 'production' | 'development' | 'test' | 'staging';

const APELIDOS: Record<NodeEnv, ReadonlySet<string>> = {
  production: new Set(['production', 'prod', 'producao', 'produção', 'prd', 'live']),
  development: new Set(['development', 'dev', 'desenvolvimento', 'local']),
  test: new Set(['test', 'testing', 'teste']),
  staging: new Set(['staging', 'stage', 'homolog', 'homologacao', 'homologação', 'hml', 'qa']),
};

export function parseNodeEnv(bruto: string | undefined = process.env.NODE_ENV): NodeEnv {
  const normalizado = (bruto ?? '').trim().toLowerCase();
  if (!normalizado) return 'production'; // padrão fail-closed
  for (const [canonico, apelidos] of Object.entries(APELIDOS) as [NodeEnv, ReadonlySet<string>][]) {
    if (apelidos.has(normalizado)) return canonico;
  }
  throw new Error(
    `NODE_ENV desconhecido: "${normalizado}" (use production/prod, development/dev, ` +
      'test ou staging/homologacao). Valor não reconhecido aborta a subida — ' +
      'nunca vira development.',
  );
}

/** True para qualquer apelido de produção (cookie Secure, HIBP, seed). */
export function isProductionEnv(bruto: string | undefined): boolean {
  return parseNodeEnv(bruto) === 'production';
}

export function loadConfig(): AppConfig {
  const nodeEnv = parseNodeEnv();
  const host = process.env.HOST ?? '0.0.0.0';
  const seedDemo = process.env.SEED_DEMO === 'true';
  // Fail-closed: conta de demonstração (login sem senha) nunca sobe
  // em produção (qualquer apelido), nem escutando fora do loopback.
  if (seedDemo && nodeEnv === 'production') {
    throw new Error('SEED_DEMO=true é recusado em produção; recusando subir com conta demo.');
  }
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
