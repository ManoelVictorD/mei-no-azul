// Suite da API contra Postgres real (job test-pg do CI).
//
// O `api.test.ts` já escolhe o driver pela variável de ambiente:
// com TEST_DATABASE_URL definida, usa PostgresStore; sem ela, SQLite.
// Este arquivo só importa a suite — não duplica nenhum teste.
import './api.test.js';
