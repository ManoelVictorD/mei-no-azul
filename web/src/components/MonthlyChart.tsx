import { brl } from '../lib/format';

export interface MonthPoint {
  month: string;
  label: string;
  receitas: number;
  despesas: number;
  faturamentoAcumulado: number;
  teto: number;
}

/**
 * Evolução mês a mês: barras de receitas (verde) e despesas (azul) +
 * linha do faturamento acumulado e linha tracejada do teto do Simples.
 * SVG desenhado à mão — sem dependência de biblioteca de gráficos.
 */
export function MonthlyChart({ series }: { series: MonthPoint[] }) {
  const width = 720;
  const height = 280;
  const padL = 64;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxBar = Math.max(1, ...series.map((s) => Math.max(s.receitas, s.despesas)));
  const maxLine = Math.max(1, ...series.map((s) => s.faturamentoAcumulado), series[0]?.teto ?? 1);
  const maxValue = Math.max(maxBar, maxLine);
  const slot = innerW / 12;
  const barW = Math.min(22, slot / 3);

  const x = (i: number) => padL + i * slot + slot / 2;
  const yBar = (v: number) => padT + innerH - (v / maxValue) * innerH;

  const linePoints = series.map((s, i) => `${x(i).toFixed(1)},${yBar(s.faturamentoAcumulado).toFixed(1)}`).join(' ');
  const tetoY = yBar(series[0]?.teto ?? 0);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxValue * f));

  return (
    <div className="w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Gráfico de receitas e despesas por mês (rolável)">
      <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[640px] w-full" role="img" aria-label="Gráfico de receitas e despesas por mês">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={width - padR} y1={yBar(t)} y2={yBar(t)} stroke="#dbeafe" strokeWidth={1} />
            <text x={padL - 8} y={yBar(t) + 4} textAnchor="end" fontSize={11} fill="#64748b">
              {t >= 100000 ? `${Math.round(t / 1000)}k` : brl(t)}
            </text>
          </g>
        ))}
        {/* Linha do teto */}
        <line x1={padL} x2={width - padR} y1={tetoY} y2={tetoY} stroke="#dc2626" strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={width - padR} y={tetoY - 6} textAnchor="end" fontSize={11} fontWeight={700} fill="#dc2626">
          Teto R$ 81 mil
        </text>
        {series.map((s, i) => (
          <g key={s.month}>
            <rect
              x={x(i) - barW - 2}
              y={yBar(s.receitas)}
              width={barW}
              height={Math.max(0, padT + innerH - yBar(s.receitas))}
              rx={3}
              fill="#10b981"
            />
            <rect
              x={x(i) + 2}
              y={yBar(s.despesas)}
              width={barW}
              height={Math.max(0, padT + innerH - yBar(s.despesas))}
              rx={3}
              fill="#1d4ed8"
            />
            <text x={x(i)} y={height - 8} textAnchor="middle" fontSize={11} fill="#64748b">
              {s.label}
            </text>
          </g>
        ))}
        <polyline points={linePoints} fill="none" stroke="#1e3a8a" strokeWidth={2.5} strokeLinejoin="round" />
        {series.map((s, i) => (
          <circle key={s.month} cx={x(i)} cy={yBar(s.faturamentoAcumulado)} r={3.5} fill="#1e3a8a" stroke="#ffffff" strokeWidth={1.5} />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-emerald-500" /> Receitas</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-blue-700" /> Despesas</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-blue-900" /> Faturamento acumulado</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-red-600" /> Teto do Simples</span>
      </div>
    </div>
  );
}
