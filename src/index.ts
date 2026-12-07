import { loadConfig } from './config.js';
import { SqliteStore } from './store-sqlite.js';
import { PostgresStore } from './store-pg.js';
import { buildApp } from './server.js';
import { startJobs } from './jobs.js';
import type { Store } from './store.js';

async function main(): Promise<void> {
  const config = loadConfig();
  let store: Store;
  if (config.databaseUrl) {
    store = new PostgresStore(config.databaseUrl);
  } else {
    store = new SqliteStore(config.sqlitePath);
  }
  await store.init();
  const app = buildApp({ config, store }, { logger: true });
  startJobs(store);
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    `mei-no-azul no ar em http://${config.host}:${config.port} (banco: ${store.kind}${config.databaseUrl ? '' : ` — ${config.sqlitePath}`})`,
  );
}

main().catch((error: unknown) => {
  console.error('Falha ao subir o mei-no-azul.', error instanceof Error ? error.message : error);
  process.exit(1);
});
