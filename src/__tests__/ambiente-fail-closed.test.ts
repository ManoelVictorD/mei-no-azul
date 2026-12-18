/**
 * Regressão ESP-11 (18/12/2026): fail-open por apelido de ambiente.
 * Antes, produção era só o literal 'production': com NODE_ENV=prod o
 * cookie de sessão subia sem Secure, a checagem de senha vazada
 * desligava e a rota de seed demo ficava disponível. Agora NODE_ENV
 * é allowlist com apelidos canonizados, desconhecido não sobe, sem
 * NODE_ENV o padrão é production e seed demo é recusado em produção
 * sob qualquer apelido.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isProductionEnv, loadConfig, type AppConfig } from '../config.js';
import { setSessionCookies } from '../http-helpers.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

function configCom(nodeEnv: string): AppConfig {
  return {
    port: 3000,
    host: '127.0.0.1',
    nodeEnv: nodeEnv as AppConfig['nodeEnv'],
    databaseUrl: null,
    sqlitePath: ':memory:',
    seedDemo: false,
    demoEmail: 'demo@mei-no-azul.local',
    demoPassword: '',
  };
}

describe('NODE_ENV fail-closed (ESP-11)', () => {
  it.each(['prod', 'production', 'PRODUCTION', 'producao', 'produção', 'prd', 'live'])(
    'apelido de produção %s canoniza para production',
    (apelido) => {
      vi.stubEnv('NODE_ENV', apelido);
      vi.stubEnv('SEED_DEMO', 'false');
      const config = loadConfig();
      expect(config.nodeEnv).toBe('production');
      expect(isProductionEnv(config.nodeEnv)).toBe(true);
    },
  );

  it.each(['prodution', 'qualquer-coisa'])('ambiente desconhecido %s não sobe', (desconhecido) => {
    vi.stubEnv('NODE_ENV', desconhecido);
    expect(() => loadConfig()).toThrow(/NODE_ENV desconhecido/);
  });

  it('sem NODE_ENV o padrão é production (fail-closed)', () => {
    vi.stubEnv('NODE_ENV', '');
    vi.stubEnv('SEED_DEMO', 'false');
    expect(loadConfig().nodeEnv).toBe('production');
  });

  it.each(['prod', 'PRODUCTION', 'prd'])(
    'SEED_DEMO=true em produção (%s) é recusado mesmo em loopback',
    (apelido) => {
      vi.stubEnv('NODE_ENV', apelido);
      vi.stubEnv('SEED_DEMO', 'true');
      vi.stubEnv('HOST', '127.0.0.1');
      expect(() => loadConfig()).toThrow(/SEED_DEMO/);
    },
  );

  it.each(['development', 'dev', 'local'])('dev explícito %s canoniza', (apelido) => {
    vi.stubEnv('NODE_ENV', apelido);
    vi.stubEnv('SEED_DEMO', 'false');
    const config = loadConfig();
    expect(config.nodeEnv).toBe('development');
    expect(isProductionEnv(config.nodeEnv)).toBe(false);
  });

  it.each(['staging', 'homologacao', 'hml', 'qa', 'test', 'teste'])(
    'homologação/teste %s é conhecido e não é produção',
    (apelido) => {
      vi.stubEnv('NODE_ENV', apelido);
      vi.stubEnv('SEED_DEMO', 'false');
      expect(isProductionEnv(loadConfig().nodeEnv)).toBe(false);
    },
  );

  it.each(['prod', 'production', 'PRODUCTION', 'prd'])(
    'cookie de sessão nasce Secure sob o apelido %s (config direta)',
    (apelido) => {
      const cookies: { nome: string; opcoes: { secure?: boolean } }[] = [];
      const reply = {
        setCookie: (nome: string, _valor: string, opcoes: { secure?: boolean }) => {
          cookies.push({ nome, opcoes });
        },
      };
      setSessionCookies(reply as never, configCom(apelido), 'token', 'csrf');
      expect(cookies).toHaveLength(2);
      expect(cookies.every((c) => c.opcoes.secure === true)).toBe(true);
    },
  );

  it('cookie em development explícito não exige Secure (http local)', () => {
    const cookies: { opcoes: { secure?: boolean } }[] = [];
    const reply = {
      setCookie: (_nome: string, _valor: string, opcoes: { secure?: boolean }) => {
        cookies.push({ opcoes });
      },
    };
    setSessionCookies(reply as never, configCom('development'), 'token', 'csrf');
    expect(cookies.every((c) => c.opcoes.secure === false)).toBe(true);
  });
});
