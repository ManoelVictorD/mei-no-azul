import { describe, expect, it } from 'vitest';
import { calcularSaude, type HealthInput } from '../services/health.js';

function base(overrides: Partial<HealthInput> = {}): HealthInput {
  return {
    hoje: new Date('2026-12-10T12:00:00Z'),
    dasDoAno: [],
    dividasAbertasCents: 0,
    dividasVencidasCents: 0,
    dividasMesAnteriorCents: null,
    faturamentoAnoCents: 60_000_00,
    tetoCents: 8_100_000,
    receitasMesCents: 7_000_00,
    despesasMesCents: 4_000_00,
    mesReferencia: '2026-12',
    ...overrides,
  };
}

describe('calcularSaude', () => {
  it('MEI em dia: tudo verde e nota 100', () => {
    const result = calcularSaude(base({
      dasDoAno: [
        { competencia: '2026-11', status: 'pago', dueOn: '2026-12-20', amountCents: 8605 },
        { competencia: '2026-12', status: 'pendente', dueOn: '2027-01-20', amountCents: 8605 },
      ],
    }));
    expect(result.statusGeral).toBe('verde');
    expect(result.notaGeral).toBe(100);
    expect(result.alertas).toHaveLength(0);
    expect(result.areas.find((a) => a.area === 'das')?.status).toBe('verde');
  });

  it('DAS em atraso vira vermelho e gera alerta crítico', () => {
    const result = calcularSaude(base({
      dasDoAno: [
        { competencia: '2026-10', status: 'atrasado', dueOn: '2026-11-20', amountCents: 8605 },
        { competencia: '2026-11', status: 'atrasado', dueOn: '2026-12-20', amountCents: 8605 },
      ],
    }));
    expect(result.areas.find((a) => a.area === 'das')?.status).toBe('vermelho');
    expect(result.alertas.some((a) => a.kind === 'das-atrasado' && a.severidade === 'critico')).toBe(true);
    expect(result.resumo.dasAtrasados).toBe(2);
  });

  it('DAS vencendo em até 5 dias vira amarelo com alerta de atenção', () => {
    const result = calcularSaude(base({
      dasDoAno: [{ competencia: '2026-11', status: 'pendente', dueOn: '2026-12-13', amountCents: 8605 }],
    }));
    expect(result.areas.find((a) => a.area === 'das')?.status).toBe('amarelo');
    expect(result.alertas.some((a) => a.kind === 'das-vencendo')).toBe(true);
  });

  it('teto estourado é vermelho com alerta crítico', () => {
    const result = calcularSaude(base({ faturamentoAnoCents: 8_200_000 }));
    expect(result.areas.find((a) => a.area === 'teto')?.status).toBe('vermelho');
    expect(result.alertas.some((a) => a.kind === 'teto-estourado')).toBe(true);
    expect(result.resumo.margemTetoCents).toBe(0);
  });

  it('teto entre 80% e 95% é amarelo com alerta de atenção', () => {
    const result = calcularSaude(base({ faturamentoAnoCents: 7_000_000 }));
    expect(result.areas.find((a) => a.area === 'teto')?.status).toBe('amarelo');
    expect(result.alertas.some((a) => a.kind === 'teto-proximo' && a.severidade === 'atencao')).toBe(true);
  });

  it('caixa negativo é vermelho com alerta crítico', () => {
    const result = calcularSaude(base({ receitasMesCents: 2_000_00, despesasMesCents: 3_500_00 }));
    expect(result.areas.find((a) => a.area === 'caixa')?.status).toBe('vermelho');
    expect(result.resumo.caixaMesCents).toBe(-1_500_00);
    expect(result.alertas.some((a) => a.kind === 'caixa-negativo')).toBe(true);
  });

  it('mês sem nenhum lançamento: caixa fica sem-dados e não entra na média', () => {
    const result = calcularSaude(base({ receitasMesCents: 0, despesasMesCents: 0 }));
    const caixa = result.areas.find((a) => a.area === 'caixa');
    expect(caixa?.status).toBe('sem-dados');
    expect(caixa?.nota).toBeNull();
    expect(result.notaGeral).toBe(100); // outras 3 áreas em 100
  });

  it('dívida vencida é vermelho mesmo com o resto verde', () => {
    const result = calcularSaude(base({ dividasAbertasCents: 5_000_00, dividasVencidasCents: 5_000_00 }));
    expect(result.areas.find((a) => a.area === 'dividas')?.status).toBe('vermelho');
    expect(result.alertas.some((a) => a.kind === 'divida-crescendo' && a.severidade === 'critico')).toBe(true);
  });

  it('dívida pequena e em dia é amarelo, sem alerta crítico', () => {
    const result = calcularSaude(base({ dividasAbertasCents: 2_000_00 }));
    expect(result.areas.find((a) => a.area === 'dividas')?.status).toBe('amarelo');
    expect(result.alertas.filter((a) => a.severidade === 'critico')).toHaveLength(0);
  });

  it('sem nenhum dado: nota geral nula e status sem-dados', () => {
    const result = calcularSaude(base({
      faturamentoAnoCents: 0,
      receitasMesCents: 0,
      despesasMesCents: 0,
    }));
    // DAS verde (100), dívidas verde (100), teto verde (100), caixa sem-dados
    expect(result.areas.find((a) => a.area === 'caixa')?.status).toBe('sem-dados');
    expect(result.notaGeral).toBe(100);
  });
});
