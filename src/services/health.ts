/**
 * mei-no-azul — cálculo da saúde do MEI (lógica pura, sem I/O).
 *
 * Quatro áreas, cada uma com semáforo (verde / amarelo / vermelho) e um
 * placar de 0 a 100 por área. A nota geral é a média ponderada das áreas
 * com dados; sem dados, a área não entra na média e é sinalizada como
 * "sem dados" (nunca inventa saúde).
 *
 * Áreas:
 * - DAS: em dia (verde) · vencendo em até 5 dias ou 1 em atraso (amarelo) ·
 *   2+ em atraso ou qualquer um com mais de 30 dias de atraso (vermelho).
 * - Dívidas: sem dívida aberta (verde) · dívida aberta até 10% do
 *   faturamento anual (amarelo) · acima disso, ou vencida, ou crescendo
 *   mês a mês (vermelho).
 * - Teto do Simples: abaixo de 80% (verde) · 80–95% (amarelo) · acima de
 *   95% ou estourado (vermelho).
 * - Caixa do mês: positivo (verde) · zerado (amarelo) · negativo (vermelho).
 *
 * Os alertas são gerados junto — mesma fonte de verdade do painel.
 */

import { HEALTH_THRESHOLDS } from '../constants.js';

export type Semaforo = 'verde' | 'amarelo' | 'vermelho' | 'sem-dados';

export interface AreaSaude {
  area: 'das' | 'dividas' | 'teto' | 'caixa';
  titulo: string;
  status: Semaforo;
  nota: number | null;
  detalhe: string;
  valor: string;
}

export interface Alerta {
  kind: string;
  severidade: 'info' | 'atencao' | 'critico';
  titulo: string;
  mensagem: string;
}

export interface DasResumo {
  competencia: string;
  status: 'pendente' | 'pago' | 'atrasado';
  dueOn: string;
  amountCents: number;
}

export interface HealthInput {
  hoje: Date;
  dasDoAno: DasResumo[];
  dividasAbertasCents: number;
  dividasVencidasCents: number;
  dividasMesAnteriorCents: number | null;
  faturamentoAnoCents: number;
  tetoCents: number;
  receitasMesCents: number;
  despesasMesCents: number;
  mesReferencia: string; // "2026-12"
}

export interface HealthResult {
  notaGeral: number | null;
  statusGeral: Semaforo;
  areas: AreaSaude[];
  alertas: Alerta[];
  resumo: {
    faturamentoAnoCents: number;
    tetoCents: number;
    percentualTeto: number;
    margemTetoCents: number;
    caixaMesCents: number;
    dividasAbertasCents: number;
    dasAtrasados: number;
    dasPendentes: number;
  };
}

function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
}

function brl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function calcularSaude(input: HealthInput): HealthResult {
  const alertas: Alerta[] = [];
  const areas: AreaSaude[] = [];
  const hoje = input.hoje;

  // ---------- DAS ----------
  const atrasados = input.dasDoAno.filter((d) => d.status === 'atrasado');
  const pendentes = input.dasDoAno.filter((d) => d.status === 'pendente');
  const vencendo = pendentes.filter((d) => {
    const dias = daysBetween(hoje, parseDateOnly(d.dueOn));
    return dias >= 0 && dias <= HEALTH_THRESHOLDS.dasVencendoDias;
  });
  const maisAtrasadoDias = atrasados.length
    ? Math.max(...atrasados.map((d) => daysBetween(parseDateOnly(d.dueOn), hoje)))
    : 0;

  let dasStatus: Semaforo;
  let dasNota: number;
  let dasDetalhe: string;
  if (atrasados.length >= 2 || maisAtrasadoDias > 30) {
    dasStatus = 'vermelho';
    dasNota = 20;
    dasDetalhe = `${atrasados.length} DAS em atraso — o mais antigo há ${maisAtrasadoDias} dias. Regularize antes de virar dívida ativa.`;
    alertas.push({
      kind: 'das-atrasado',
      severidade: 'critico',
      titulo: 'DAS em atraso',
      mensagem: `${atrasados.length} guia(s) do DAS em atraso. DAS atrasado gera multa e juros e, sem regularização, vira dívida ativa.`,
    });
  } else if (atrasados.length === 1 || vencendo.length > 0) {
    dasStatus = 'amarelo';
    dasNota = atrasados.length === 1 ? 55 : 75;
    dasDetalhe = atrasados.length === 1
      ? `1 DAS em atraso (${atrasados[0]?.competencia}). Pague quanto antes para não acumular multa.`
      : `DAS de ${vencendo[0]?.competencia} vence em ${daysBetween(hoje, parseDateOnly(vencendo[0]?.dueOn ?? ''))} dia(s).`;
    if (atrasados.length === 1) {
      alertas.push({
        kind: 'das-atrasado',
        severidade: 'atencao',
        titulo: 'DAS em atraso',
        mensagem: `A guia de ${atrasados[0]?.competencia} está em atraso. Pague no Portal do Simples Nacional.`,
      });
    } else {
      alertas.push({
        kind: 'das-vencendo',
        severidade: 'atencao',
        titulo: 'DAS vencendo',
        mensagem: `A guia de ${vencendo[0]?.competencia} vence em ${daysBetween(hoje, parseDateOnly(vencendo[0]?.dueOn ?? ''))} dia(s) (dia 20).`,
      });
    }
  } else {
    dasStatus = 'verde';
    dasNota = 100;
    dasDetalhe = pendentes.length
      ? `DAS em dia. Próximo vencimento: ${pendentes[0]?.dueOn?.split('-').reverse().join('/')} (${pendentes[0]?.competencia}).`
      : 'Nenhum DAS pendente neste ano.';
  }
  areas.push({
    area: 'das',
    titulo: 'DAS',
    status: dasStatus,
    nota: dasNota,
    detalhe: dasDetalhe,
    valor: `${atrasados.length} em atraso · ${pendentes.length} pendente(s)`,
  });

  // ---------- Dívidas ----------
  let dividasStatus: Semaforo;
  let dividasNota: number;
  let dividasDetalhe: string;
  const crescendo = input.dividasMesAnteriorCents !== null
    && input.dividasAbertasCents > input.dividasMesAnteriorCents;
  const proporcaoDivida = input.faturamentoAnoCents > 0
    ? input.dividasAbertasCents / input.faturamentoAnoCents
    : (input.dividasAbertasCents > 0 ? 1 : 0);
  if (input.dividasVencidasCents > 0 || proporcaoDivida > 0.1 || crescendo) {
    dividasStatus = 'vermelho';
    dividasNota = input.dividasVencidasCents > 0 ? 15 : 40;
    dividasDetalhe = input.dividasVencidasCents > 0
      ? `${brl(input.dividasVencidasCents)} em dívidas vencidas. Dívida vencida pode ir para dívida ativa e tirar o MEI do Simples.`
      : crescendo
        ? `Dívidas crescendo: ${brl(input.dividasAbertasCents)} em aberto, acima do mês anterior.`
        : `Dívidas em aberto (${brl(input.dividasAbertasCents)}) acima de 10% do faturamento do ano.`;
    alertas.push({
      kind: 'divida-crescendo',
      severidade: 'critico',
      titulo: 'Dívidas em alerta',
      mensagem: dividasDetalhe,
    });
  } else if (input.dividasAbertasCents > 0) {
    dividasStatus = 'amarelo';
    dividasNota = 70;
    dividasDetalhe = `${brl(input.dividasAbertasCents)} em dívidas abertas (dentro de 10% do faturamento). Acompanhe para não crescer.`;
  } else {
    dividasStatus = 'verde';
    dividasNota = 100;
    dividasDetalhe = 'Nenhuma dívida registrada. Continue assim.';
  }
  areas.push({
    area: 'dividas',
    titulo: 'Dívidas',
    status: dividasStatus,
    nota: dividasNota,
    detalhe: dividasDetalhe,
    valor: brl(input.dividasAbertasCents),
  });

  // ---------- Teto do Simples ----------
  const percentualTeto = input.tetoCents > 0 ? input.faturamentoAnoCents / input.tetoCents : 0;
  const margemTetoCents = Math.max(0, input.tetoCents - input.faturamentoAnoCents);
  let tetoStatus: Semaforo;
  let tetoNota: number;
  let tetoDetalhe: string;
  if (percentualTeto >= 1) {
    tetoStatus = 'vermelho';
    tetoNota = 5;
    tetoDetalhe = `Teto estourado: ${brl(input.faturamentoAnoCents)} de ${brl(input.tetoCents)}. Acima de R$ 81 mil/ano o MEI é excluído do Simples — procure o contador com urgência.`;
    alertas.push({
      kind: 'teto-estourado',
      severidade: 'critico',
      titulo: 'Teto do Simples estourado',
      mensagem: 'O faturamento do ano passou de R$ 81 mil. O MEI precisa ser desenquadrado — fale com o contador antes do fim do ano.',
    });
  } else if (percentualTeto >= HEALTH_THRESHOLDS.tetoCritico) {
    tetoStatus = 'vermelho';
    tetoNota = 30;
    tetoDetalhe = `${(percentualTeto * 100).toFixed(0)}% do teto usado — restam ${brl(margemTetoCents)}. Risco alto de estourar antes do fim do ano.`;
    alertas.push({
      kind: 'teto-proximo',
      severidade: 'critico',
      titulo: 'Teto do Simples quase no limite',
      mensagem: `Faltam ${brl(margemTetoCents)} para o teto de R$ 81 mil. Planeje as vendas do resto do ano.`,
    });
  } else if (percentualTeto >= HEALTH_THRESHOLDS.tetoAlerta) {
    tetoStatus = 'amarelo';
    tetoNota = 60;
    tetoDetalhe = `${(percentualTeto * 100).toFixed(0)}% do teto usado — restam ${brl(margemTetoCents)} para o ano.`;
    alertas.push({
      kind: 'teto-proximo',
      severidade: 'atencao',
      titulo: 'Teto do Simples se aproximando',
      mensagem: `Você já usou ${(percentualTeto * 100).toFixed(0)}% do teto anual de R$ 81 mil. Restam ${brl(margemTetoCents)}.`,
    });
  } else {
    tetoStatus = 'verde';
    tetoNota = 100;
    tetoDetalhe = `${(percentualTeto * 100).toFixed(0)}% do teto usado — restam ${brl(margemTetoCents)} para o ano.`;
  }
  areas.push({
    area: 'teto',
    titulo: 'Teto do Simples',
    status: tetoStatus,
    nota: tetoNota,
    detalhe: tetoDetalhe,
    valor: `${brl(input.faturamentoAnoCents)} de ${brl(input.tetoCents)}`,
  });

  // ---------- Caixa do mês ----------
  const caixaMesCents = input.receitasMesCents - input.despesasMesCents;
  let caixaStatus: Semaforo;
  let caixaNota: number;
  let caixaDetalhe: string;
  if (caixaMesCents < 0) {
    caixaStatus = 'vermelho';
    caixaNota = 25;
    caixaDetalhe = `Caixa do mês negativo em ${brl(Math.abs(caixaMesCents))}. As despesas superaram as receitas — revise os gastos antes do próximo vencimento.`;
    alertas.push({
      kind: 'caixa-negativo',
      severidade: 'critico',
      titulo: 'Caixa do mês negativo',
      mensagem: `O mês fecha ${brl(Math.abs(caixaMesCents))} no vermelho. Separe o DAS e as dívidas antes de novos gastos.`,
    });
  } else if (caixaMesCents === 0 && input.receitasMesCents === 0 && input.despesasMesCents === 0) {
    caixaStatus = 'sem-dados';
    caixaNota = 0;
    caixaDetalhe = 'Nenhum lançamento neste mês. Registre receitas e despesas (ou importe o CSV) para enxergar o caixa.';
  } else if (caixaMesCents === 0) {
    caixaStatus = 'amarelo';
    caixaNota = 55;
    caixaDetalhe = 'Caixa do mês zerado: receitas e despesas se igualaram. Não sobrou reserva.';
  } else {
    caixaStatus = 'verde';
    caixaNota = 100;
    caixaDetalhe = `Caixa do mês positivo em ${brl(caixaMesCents)}.`;
  }
  areas.push({
    area: 'caixa',
    titulo: 'Caixa do mês',
    status: caixaStatus,
    nota: caixaStatus === 'sem-dados' ? null : caixaNota,
    detalhe: caixaDetalhe,
    valor: brl(caixaMesCents),
  });

  // ---------- Nota geral ----------
  const notasValidas = areas.filter((a) => a.nota !== null).map((a) => a.nota as number);
  const notaGeral = notasValidas.length
    ? Math.round(notasValidas.reduce((s, n) => s + n, 0) / notasValidas.length)
    : null;
  const statusGeral: Semaforo = notaGeral === null
    ? 'sem-dados'
    : notaGeral >= 85 ? 'verde' : notaGeral >= 55 ? 'amarelo' : 'vermelho';

  return {
    notaGeral,
    statusGeral,
    areas,
    alertas,
    resumo: {
      faturamentoAnoCents: input.faturamentoAnoCents,
      tetoCents: input.tetoCents,
      percentualTeto,
      margemTetoCents,
      caixaMesCents,
      dividasAbertasCents: input.dividasAbertasCents,
      dasAtrasados: atrasados.length,
      dasPendentes: pendentes.length,
    },
  };
}
