/**
 * Constantes fiscais do MEI — valores de 2026, com fonte.
 *
 * DAS 2026 (salário mínimo R$ 1.621,00 — Decreto 12.797/2025; INSS 5% = R$ 81,05):
 * - Comércio ou indústria: R$ 82,05 (INSS R$ 81,05 + ICMS R$ 1,00)
 * - Prestação de serviços: R$ 86,05 (INSS R$ 81,05 + ISS R$ 5,00)
 * - Comércio e serviços: R$ 87,05 (INSS + ICMS + ISS)
 * - MEI Caminhoneiro: INSS 12% = R$ 194,52 (+ R$ 1,00 ICMS e/ou R$ 5,00 ISS)
 * Vencimento: dia 20 do mês seguinte à competência.
 * Fonte: Receita Federal — Simples Nacional
 * (https://www8.receita.fazenda.gov.br/simplesnacional/Noticias/NoticiaCompleta.aspx?id=c3b2044c-ff97-432a-b33c-ecf2a3df6dc3)
 *
 * Teto do Simples Nacional para MEI: R$ 81.000,00/ano (LC 123/2006, art. 18-A;
 * LC 155/2016; sem reajuste desde 2018).
 *
 * Estes valores vivem AQUI, versionados, e são editáveis pelo MEI no perfil —
 * nunca fixos no código sem possibilidade de ajuste. Em janeiro de cada ano
 * o valor do DAS muda com o salário mínimo: conferir no Portal do Simples.
 */

export const DAS_2026_CENTS = {
  comercio: 8205,
  servicos: 8605,
  misto: 8705,
  caminhoneiro: 19552, // base intermunicipal/interestadual (INSS 12% + ICMS); ver README
} as const;

export type ActivityType = keyof typeof DAS_2026_CENTS;

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  comercio: 'Comércio ou indústria',
  servicos: 'Prestação de serviços',
  misto: 'Comércio e serviços',
  caminhoneiro: 'Transportador autônomo de cargas (MEI Caminhoneiro)',
};

export const SIMPLES_CEILING_CENTS_2026 = 8_100_000; // R$ 81.000,00
export const DAS_DUE_DAY = 20;

export const HEALTH_THRESHOLDS = {
  /** % do teto a partir da qual o alerta "se aproximando" dispara. */
  tetoAlerta: 0.8,
  /** % do teto a partir da qual o status fica crítico. */
  tetoCritico: 0.95,
  /** Dias antes do vencimento do DAS para alertar "vencendo". */
  dasVencendoDias: 5,
} as const;

/** Itens padrão do checklist de regularização (o MEI pode marcar/desmarcar). */
export const CHECKLIST_PADRAO: Array<{ key: string; label: string }> = [
  { key: 'das-mes', label: 'Pagar o DAS do mês (vence dia 20)' },
  { key: 'das-atrasados', label: 'Quitar DAS em atraso, se houver' },
  { key: 'dasn-simei', label: 'Entregar a DASN-SIMEI do ano (até 31 de maio)' },
  { key: 'dividas-ecac', label: 'Conferir dívidas no e-CAC / Portal do Simples' },
  { key: 'parcelamento', label: 'Avaliar parcelamento de débitos, se houver' },
  { key: 'faturamento-teto', label: 'Conferir o faturamento acumulado contra o teto de R$ 81 mil' },
  { key: 'notas-fiscais', label: 'Emitir nota fiscal das vendas/prestações do mês' },
  { key: 'relatorio-mensal', label: 'Preencher o Relatório Mensal de Receitas Brutas' },
  { key: 'caixa-separado', label: 'Separar o caixa do MEI do caixa pessoal' },
  { key: 'reserva-das', label: 'Separar o valor do DAS do próximo mês' },
];
