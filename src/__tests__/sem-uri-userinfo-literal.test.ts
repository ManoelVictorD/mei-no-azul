/**
 * Regressão (21/12/2026, auditoria quíntupla frente D): o scan agendado
 * do TruffleHog (histórico completo, run 50789115393) reprovou com 1
 * achado unverified de URI placeholder com userinfo no
 * docker-compose.yml antigo (verified=0, host interno do compose). O
 * literal já tinha saído do HEAD (só interpolação de ambiente); esta
 * trava barra a reincidência: nenhuma URI de banco com usuário e senha
 * literais em um único literal no compose, no .env.example e no README.
 * Senha de compose vem do ambiente, nunca embutida.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Padrão montado em pedaços para o próprio teste não conter o literal.
const ESQUEMAS = ['postgres', 'postgresql', 'mysql', 'mongodb', 'redis', 'amqp'];
const URI_USERINFO_LITERAL = new RegExp(
  '(?:' + ESQUEMAS.join('|') + '):' + '//' + '[^\\s"\'{}:]+:[^\\s"\'{}@]+@',
);

describe('sem URI com userinfo literal (regressão TruffleHog 21/12)', () => {
  it('o padrão pega o literal antigo e ignora interpolação de ambiente', () => {
    const antigo = ['postgres:', '//mei:senha@', 'db:5432/mei_no_azul'].join('');
    const interpolado = 'DATABASE_URL: ${DATABASE_URL:?defina no ambiente}';
    expect(URI_USERINFO_LITERAL.test(antigo)).toBe(true);
    expect(URI_USERINFO_LITERAL.test(interpolado)).toBe(false);
  });

  it('compose, .env.example e README sem o literal no HEAD', () => {
    const alvos = ['docker-compose.yml', '.env.example', 'README.md'];
    const ofensores = alvos.filter((rel) =>
      URI_USERINFO_LITERAL.test(readFileSync(join(RAIZ, rel), 'utf8')),
    );
    expect(ofensores).toEqual([]);
  });
});
